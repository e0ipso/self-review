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
      changes that belong together (for example "Core change", "Tests",
      "Generated/mechanical") and explains, in one line, why they are
      grouped and where they sit in the reading order.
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
    - Notes orient; they do not judge. A note explains what a line does or
      why it matters. A check asks the reviewer to verify one thing.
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

  <xs:simpleType name="CommitShaType">
    <xs:annotation>
      <xs:documentation>
        A full lowercase hex git object name: 40 characters (SHA-1) or 64
        (SHA-256). No abbreviations or revision names.
      </xs:documentation>
    </xs:annotation>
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
    <xs:annotation>
      <xs:documentation>Same values as RemoteForgeEnum in the review schema.</xs:documentation>
    </xs:annotation>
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
        the diff the guide describes; none affect presentation. Guide mode
        loads the diff they pin and accepts exactly one set:
        - the four remote-* attributes: a remote pull/merge request;
        - base-sha and head-sha: "git diff base-sha head-sha", content
          from head-sha;
        - base-sha and diff-fingerprint: an uncommitted diff. A fingerprint
          mismatch is a warning, not an error.
        XSD 1.0 cannot express these sets, so the consumer enforces them.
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
            Ordered reading groups (chapters). The first group should hold
            the changes the reviewer must understand first (the core of
            the change); later groups hold consequences, tests, and
            mechanical fallout.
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
          display label only; the SHAs define the diff. Example: "--staged",
          "main..feature-branch", "HEAD~3". Plain revisions only: no
          pathspecs and no diff options. Present only for a git diff.
        </xs:documentation>
      </xs:annotation>
    </xs:attribute>
    <xs:attribute name="repository" type="xs:string" use="optional">
      <xs:annotation>
        <xs:documentation>
          Absolute path to the repository root the guide was generated in.
          A location hint, used when the launch directory's repository
          does not hold the pinned commits. Present only for a git diff.
        </xs:documentation>
      </xs:annotation>
    </xs:attribute>
    <xs:attribute name="base-sha" type="sg:CommitShaType" use="optional">
      <xs:annotation>
        <xs:documentation>
          Commit the diff starts from; for a range, including "A..B", the
          merge-base of its ends. Required for every local git diff guide.
        </xs:documentation>
      </xs:annotation>
    </xs:attribute>
    <xs:attribute name="head-sha" type="sg:CommitShaType" use="optional">
      <xs:annotation>
        <xs:documentation>
          Commit the diff ends at. Absent for an uncommitted diff.
        </xs:documentation>
      </xs:annotation>
    </xs:attribute>
    <xs:attribute name="diff-fingerprint" type="sg:Sha256HexType" use="optional">
      <xs:annotation>
        <xs:documentation>
          sha256 hex of the uncommitted diff, computed as the
          self-review-guide skill's guide-fingerprint block does.
        </xs:documentation>
      </xs:annotation>
    </xs:attribute>
    <xs:attribute name="remote-url" type="xs:string" use="optional">
      <xs:annotation>
        <xs:documentation>
          URL of the remote pull/merge request, for example
          "https://github.com/owner/repo/pull/42".
        </xs:documentation>
      </xs:annotation>
    </xs:attribute>
    <xs:attribute name="remote-forge" type="sg:RemoteForgeType" use="optional">
      <xs:annotation>
        <xs:documentation>Which forge hosts the remote PR/MR.</xs:documentation>
      </xs:annotation>
    </xs:attribute>
    <xs:attribute name="remote-base-sha" type="xs:string" use="optional">
      <xs:annotation>
        <xs:documentation>
          PR/MR base commit when the guide was generated. With
          remote-head-sha it pins the snapshot even after the branch moves.
        </xs:documentation>
      </xs:annotation>
    </xs:attribute>
    <xs:attribute name="remote-head-sha" type="xs:string" use="optional">
      <xs:annotation>
        <xs:documentation>PR/MR head commit when the guide was generated.</xs:documentation>
      </xs:annotation>
    </xs:attribute>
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
            One line explaining why these changes form a group and what
            the reviewer should look for in them (e.g., "The retry wrapper
            everything else calls; read this first"). Plain text, a single
            sentence; no Markdown, no line breaks.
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
          Short display name for the group, e.g. "Core change", "Tests",
          "Generated/mechanical". Shown as the chapter heading; keep it to
          a few words.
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
            The insight: plain prose, one or two sentences, explaining
            what the line does or why it matters. No Markdown, no
            verdicts.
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
