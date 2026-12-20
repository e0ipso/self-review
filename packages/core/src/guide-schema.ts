// packages/core/src/guide-schema.ts
// Embedded copy of the walkthrough guide XSD for validation.

// This MUST stay byte-identical to the on-disk copy at
// .agents/skills/self-review-guide/assets/self-review-guide-v2.xsd;
// the sync test in xsd-schema.test.ts enforces it.
export const GUIDE_XSD_SCHEMA = `<?xml version="1.0" encoding="UTF-8"?>
<xs:schema
  xmlns:xs="http://www.w3.org/2001/XMLSchema"
  xmlns:sg="urn:self-review-guide:v2"
  targetNamespace="urn:self-review-guide:v2"
  elementFormDefault="qualified"
>

  <!--
    self-review guide XML Schema v2
    ===============================
    Defines the walkthrough guide sidecar for the self-review application.
    This schema is designed to be both machine-validated and fed to an LLM
    so it can author valid guide documents from the schema alone. v2
    replaces v1; consumers do not read v1 guides.

    Key concepts:
    - A <guide> is a read-only orientation aid generated BEFORE a review
      starts. Guide mode loads it only from a path the reviewer names
      explicitly, and the review UI never writes one.
    - The optional <overview> is short Markdown prose shown before the
      first chapter, orienting the reviewer to the change as a whole.
    - Each <group> is one chapter of the walkthrough. It names a set of
      changes that belong together, named for what changed (for example
      "Retry wrapper" or "Client and job callers"), and explains, in one
      line, where it sits in the reading order.
    - Each <slice> inside a group points at one diff file by its
      repository-relative path, optionally narrowed to a line range, and
      carries a one-line description of the role that part of the file
      plays in the change.
    - Each <note> inside a slice is a short insight anchored to one line
      of that file. It may carry one <check>: a verification prompt the
      reviewer can tick off.

    Slices and line ranges:
    - A slice without line attributes covers the whole file.
    - A slice may give a new-side range (new-start and new-end), an
      old-side range (old-start and old-end), or both. Bounds are 1-based
      and inclusive. A side's range needs both of its bounds: give
      new-start and new-end together, and old-start and old-end together,
      with start not greater than end. XSD 1.0 cannot express this pairing,
      so the consumer rejects a half-range.
    - A range selects diff hunks, not single lines: a slice claims every
      hunk whose span on that side intersects the range. Use ranges to
      split a file with several distinct concerns across chapters.
    - First claim wins. Slices are matched in document order, and a hunk
      already claimed by an earlier slice is not claimed again, so
      overlapping ranges never show a hunk twice.
    - The same path may appear in several slices, in the same group or in
      different groups.

    Notes and checks:
    - A note anchors to exactly one line: line="N" on side="new" (the
      default) or side="old". Use the new side for added and context lines
      and the old side for deleted lines.
    - A note whose anchor matches no line shown in its slice (for example
      in a stale guide) is not dropped: the consumer shows it at the top
      of its slice. If the slice claims no hunk at all, its notes move to
      the slice that shows the hunk nearest their line.
    - Notes orient; they do not judge. A note says what the code alone
      does not say: why it is shaped this way, what it connects to, or
      what changed from before. It never restates what the line plainly
      does. A check asks the reviewer to verify one thing.
    - Check state is session-local. It lives only in the review UI and is
      never written to review.xml.

    Ordering:
    - Document order IS the reading order. Groups are presented in the
      order they appear, slices within a group in the order they appear,
      and notes within a slice in line order. There are no explicit
      ordering attributes; to reorder, reorder the elements.

    Presentation only, never suppression:
    - This vocabulary labels and orders content; it cannot hide it. There
      is deliberately no element or attribute that hides, collapses, or
      marks a file or hunk as skippable, and none that gives a verdict,
      severity, or confidence; none may be added to v2. Files in the diff
      that no slice mentions, and hunks that no slice claims, remain fully
      visible in an implicit trailing "Everything else" group; slices
      whose path matches nothing in the diff are silently ignored.

    Validation and tolerance:
    - In guide mode, a guide that fails this schema or lacks the
      diff-identity attributes it needs (see GuideType) is a hard error,
      so validate before writing the file.
    - Reconciling a valid guide with the diff stays tolerant, as above.
  -->

  <!-- ===== Root element ===== -->

  <xs:element name="guide" type="sg:GuideType">
    <xs:annotation>
      <xs:documentation>
        Root element of a self-review walkthrough guide sidecar. Contains
        an optional overview followed by zero or more ordered groups.
      </xs:documentation>
    </xs:annotation>
  </xs:element>

  <!-- ===== Simple types ===== -->

  <xs:simpleType name="SideType">
    <xs:annotation>
      <xs:documentation>
        Which side of the diff a line number refers to: "new" for the
        post-change file (added and context lines), "old" for the
        pre-change file (deleted lines).
      </xs:documentation>
    </xs:annotation>
    <xs:restriction base="xs:string">
      <xs:enumeration value="new" />
      <xs:enumeration value="old" />
    </xs:restriction>
  </xs:simpleType>

  <!-- Full lowercase hex git object name (SHA-1 or SHA-256); no abbreviations. -->
  <xs:simpleType name="CommitShaType">
    <xs:restriction base="xs:string">
      <xs:pattern value="[0-9a-f]{40}|[0-9a-f]{64}" />
    </xs:restriction>
  </xs:simpleType>

  <xs:simpleType name="Sha256HexType">
    <xs:restriction base="xs:string">
      <xs:pattern value="[0-9a-f]{64}" />
    </xs:restriction>
  </xs:simpleType>

  <xs:simpleType name="RemoteForgeType">
    <xs:restriction base="xs:string">
      <xs:enumeration value="github" />
      <xs:enumeration value="gitlab" />
    </xs:restriction>
  </xs:simpleType>

  <!-- ===== Complex types ===== -->

  <xs:complexType name="GuideType">
    <xs:annotation>
      <xs:documentation>
        The whole walkthrough guide. The optional root attributes record
        the diff it describes; guide mode loads exactly one set (XSD 1.0
        cannot express this, so the consumer enforces it):
        - remote-url, remote-base-sha, remote-head-sha: a PR/MR snapshot;
        - base-sha and head-sha: "git diff base-sha head-sha";
        - base-sha and diff-fingerprint: an uncommitted diff, with a
          warning if it changed since the guide was written.
      </xs:documentation>
    </xs:annotation>
    <xs:sequence>
      <xs:element name="overview" type="xs:string" minOccurs="0">
        <xs:annotation>
          <xs:documentation>
            Review-level orientation prose shown before the first chapter.
            Markdown formatting is allowed, including fenced code blocks;
            a fenced code block labelled "mermaid" may be used for a
            diagram of the change.
            Keep it short: a few sentences saying what the change does and
            where to start reading, not a restatement of every file.
          </xs:documentation>
        </xs:annotation>
      </xs:element>
      <xs:element name="group" type="sg:GroupType" minOccurs="0" maxOccurs="unbounded">
        <xs:annotation>
          <xs:documentation>
            Ordered reading groups (chapters), in dependency order: the
            contract or data shape first, then the code that implements
            it, then its callers. A test goes in the group of the code it
            proves. Later groups hold mechanical fallout such as
            snapshots, fixtures, lockfiles, and generated files.
          </xs:documentation>
        </xs:annotation>
      </xs:element>
    </xs:sequence>
    <xs:attribute name="timestamp" type="xs:dateTime" use="optional">
      <xs:annotation>
        <xs:documentation>
          ISO 8601 timestamp of when the guide was generated.
        </xs:documentation>
      </xs:annotation>
    </xs:attribute>
    <xs:attribute name="git-diff-args" type="xs:string" use="optional">
      <xs:annotation>
        <xs:documentation>
          The git diff arguments the guide was generated against, as a
          display label: the SHAs define the diff. Plain revisions and
          --staged/--cached only. Example: "--staged", "main..feature".
        </xs:documentation>
      </xs:annotation>
    </xs:attribute>
    <xs:attribute name="repository" type="xs:string" use="optional">
      <xs:annotation>
        <xs:documentation>
          Absolute path to the repository root the guide was generated in,
          tried when the launch directory lacks the pinned commits.
        </xs:documentation>
      </xs:annotation>
    </xs:attribute>
    <!-- base-sha is the merge-base for a range, including "A..B". -->
    <xs:attribute name="base-sha" type="sg:CommitShaType" use="optional" />
    <xs:attribute name="head-sha" type="sg:CommitShaType" use="optional" />
    <!-- Computed by the self-review-guide skill's guide-fingerprint block. -->
    <xs:attribute name="diff-fingerprint" type="sg:Sha256HexType" use="optional" />
    <xs:attribute name="remote-url" type="xs:string" use="optional" />
    <xs:attribute name="remote-forge" type="sg:RemoteForgeType" use="optional" />
    <xs:attribute name="remote-base-sha" type="xs:string" use="optional" />
    <xs:attribute name="remote-head-sha" type="xs:string" use="optional" />
  </xs:complexType>

  <xs:complexType name="GroupType">
    <xs:annotation>
      <xs:documentation>
        A named chapter of related slices with a one-line rationale.
        Groups are labels for orientation, never suppressions: a consumer
        shows every group and every slice in it. Position in the document
        is position in the reading order.
      </xs:documentation>
    </xs:annotation>
    <xs:sequence>
      <xs:element name="rationale" type="xs:string">
        <xs:annotation>
          <xs:documentation>
            One line saying why this group comes at this point in the
            reading order, or what changed from before (e.g., "Every later
            chapter calls this wrapper, so its contract comes first").
            Plain text, a single sentence; no Markdown, no line breaks.
          </xs:documentation>
        </xs:annotation>
      </xs:element>
      <xs:element name="slice" type="sg:SliceType" minOccurs="1" maxOccurs="unbounded">
        <xs:annotation>
          <xs:documentation>
            The slices in this group, in reading order. A group must list
            at least one slice; do not author empty placeholder groups.
            Each hunk belongs to the first slice that claims it, and hunks
            no slice claims are not hidden: the consumer shows them in an
            implicit trailing "Everything else" group.
          </xs:documentation>
        </xs:annotation>
      </xs:element>
    </xs:sequence>
    <xs:attribute name="name" type="xs:string" use="required">
      <xs:annotation>
        <xs:documentation>
          Short display name for the group that says what changed, e.g.
          "Retry wrapper", not a category such as "Core change" or
          "Tests". Shown as the chapter heading; keep it to a few words
          and put the word that tells it apart first.
        </xs:documentation>
      </xs:annotation>
    </xs:attribute>
  </xs:complexType>

  <xs:complexType name="SliceType">
    <xs:annotation>
      <xs:documentation>
        One file, or part of one file, in a group. The path must match a
        file in the diff being reviewed; slices whose path matches nothing
        in the diff are silently dropped by the consumer, so a stale guide
        degrades instead of erroring. Without line attributes the slice
        covers the whole file. With a range it claims the hunks whose span
        on that side intersects the range. Give both bounds of a side or
        neither.
      </xs:documentation>
    </xs:annotation>
    <xs:sequence>
      <xs:element name="description" type="xs:string">
        <xs:annotation>
          <xs:documentation>
            One line describing the role this file, or this part of it,
            plays in the change (e.g., "Adds the retry wrapper that
            everything else calls"). Plain text, a single sentence; no
            Markdown, no line breaks.
          </xs:documentation>
        </xs:annotation>
      </xs:element>
      <xs:element name="note" type="sg:NoteType" minOccurs="0" maxOccurs="unbounded">
        <xs:annotation>
          <xs:documentation>
            Line-anchored insights shown inline in the diff, between the
            rows of this slice. Use them sparingly, for lines where a
            short explanation saves the reviewer real effort.
          </xs:documentation>
        </xs:annotation>
      </xs:element>
    </xs:sequence>
    <xs:attribute name="path" type="xs:string" use="required">
      <xs:annotation>
        <xs:documentation>
          File path relative to the repository root, using the same
          convention as review.xml file paths. For renamed files, use the
          new path.
        </xs:documentation>
      </xs:annotation>
    </xs:attribute>
    <xs:attribute name="new-start" type="xs:positiveInteger" use="optional">
      <xs:annotation>
        <xs:documentation>
          First line (1-based, inclusive) of the new-side range. Requires
          new-end.
        </xs:documentation>
      </xs:annotation>
    </xs:attribute>
    <xs:attribute name="new-end" type="xs:positiveInteger" use="optional">
      <xs:annotation>
        <xs:documentation>
          Last line (1-based, inclusive) of the new-side range. Requires
          new-start and must not be less than it.
        </xs:documentation>
      </xs:annotation>
    </xs:attribute>
    <xs:attribute name="old-start" type="xs:positiveInteger" use="optional">
      <xs:annotation>
        <xs:documentation>
          First line (1-based, inclusive) of the old-side range. Requires
          old-end.
        </xs:documentation>
      </xs:annotation>
    </xs:attribute>
    <xs:attribute name="old-end" type="xs:positiveInteger" use="optional">
      <xs:annotation>
        <xs:documentation>
          Last line (1-based, inclusive) of the old-side range. Requires
          old-start and must not be less than it.
        </xs:documentation>
      </xs:annotation>
    </xs:attribute>
  </xs:complexType>

  <xs:complexType name="NoteType">
    <xs:annotation>
      <xs:documentation>
        A short insight anchored to one line of the slice's file. If the
        anchor matches no line shown in the slice, the consumer shows the
        note at the top of the slice instead of dropping it. If the slice
        claims no hunk, the note moves to the slice that shows the hunk
        nearest its line.
      </xs:documentation>
    </xs:annotation>
    <xs:sequence>
      <xs:element name="text" type="xs:string">
        <xs:annotation>
          <xs:documentation>
            The insight: plain prose, one or two sentences, saying what
            the code alone does not say, such as why it is shaped this way
            or what changed from before. No Markdown, no verdicts.
          </xs:documentation>
        </xs:annotation>
      </xs:element>
      <xs:element name="check" type="xs:string" minOccurs="0">
        <xs:annotation>
          <xs:documentation>
            One verification prompt the reviewer can tick off (e.g., "Is
            the cap applied before the jitter?"). Plain text, a single
            question or instruction. Its checked state is session-local
            and never written to review.xml.
          </xs:documentation>
        </xs:annotation>
      </xs:element>
    </xs:sequence>
    <xs:attribute name="line" type="xs:positiveInteger" use="required">
      <xs:annotation>
        <xs:documentation>
          The 1-based line number the note anchors to, on the given side.
        </xs:documentation>
      </xs:annotation>
    </xs:attribute>
    <xs:attribute name="side" type="sg:SideType" use="optional" default="new">
      <xs:annotation>
        <xs:documentation>
          The diff side of the anchor line: "new" (default) for added and
          context lines, "old" for deleted lines.
        </xs:documentation>
      </xs:annotation>
    </xs:attribute>
  </xs:complexType>

</xs:schema>`;
