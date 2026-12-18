// Embed the XSD schema for validation.
// This MUST stay byte-identical to the on-disk canonical copy
// (.agents/skills/self-review-apply/assets/self-review-v3.xsd);
// the sync test in xsd-schema.test.ts enforces it.
export const XSD_SCHEMA = `<?xml version="1.0" encoding="UTF-8"?>
<xs:schema
  xmlns:xs="http://www.w3.org/2001/XMLSchema"
  xmlns:sr="urn:self-review:v3"
  targetNamespace="urn:self-review:v3"
  elementFormDefault="qualified"
>

  <!--
    self-review XML Schema v3
    =========================
    Defines the output format for the self-review application.
    This schema is designed to be both machine-validated and
    fed to an LLM so it can understand the structure of review feedback.

    Key concepts:
    - A <review> contains zero or more review-level <comment> elements,
      then one <file> per file in the diff.
    - A review-level <comment> is about the change as a whole, or about
      code the diff does not touch. It has no line attributes and no
      <suggestion>. It names a location outside the diff in its body, as
      plain text such as "utils/retry.ts:40".
    - A <file> contains zero or more <comment> elements.
    - A <comment> in a <file> with no line attributes is a file-level
      comment.
    - A <comment> with old-line-start/old-line-end refers to lines
      in the pre-change version of the file (typically deleted lines).
    - A <comment> with new-line-start/new-line-end refers to lines
      in the post-change version of the file (added or context lines).
    - Exactly one pair (old-line-* or new-line-*) should be present
      for line-level comments. This constraint cannot be expressed in
      XSD 1.0 and is enforced by the application.
    - A <comment> may carry an ordered list of <reply> children, which
      are turns in a conversation about that comment.

    Changes from v1:
    - <comment> gained two optional attributes, severity and confidence,
      so an automated consumer can threshold on findings instead of
      applying all of them or none of them. See CommentType.

    Changes from v2:
    - <comment> gained an optional, unbounded <reply> child, so a finding
      and the responses to it form a single legible thread instead of a
      set of disconnected assertions. See ReplyType.

    Amended in place (still v3):
    - The review root gained optional remote-url, remote-base-sha,
      remote-head-sha and remote-forge attributes, and <comment> and
      <reply> gained an optional remote-id attribute, so a review taken
      against a remote pull/merge request records its provenance. Purely
      additive: a document carrying none of them is unchanged. See
      ReviewType.
    - The review root gained optional review-level <comment> children,
      before every <file>, for feedback about the change as a whole or
      about code outside the diff. Purely additive: a document with no
      review-level comments is unchanged. See ReviewLevelCommentType.
  -->

  <!-- ===== Root element ===== -->

  <xs:element name="review" type="sr:ReviewType">
    <xs:annotation>
      <xs:documentation>
        Root element of a self-review output file. Contains zero or more
        review-level comment elements, then one file element per file in
        the git diff, including files with no comments.
      </xs:documentation>
    </xs:annotation>
  </xs:element>

  <!-- ===== Complex types ===== -->

  <xs:complexType name="ReviewType">
    <xs:sequence>
      <xs:element name="comment" type="sr:ReviewLevelCommentType" minOccurs="0" maxOccurs="unbounded">
        <xs:annotation>
          <xs:documentation>
            Optional review-level comments. They come before every file
            element. See ReviewLevelCommentType.
          </xs:documentation>
        </xs:annotation>
      </xs:element>
      <xs:element name="file" type="sr:FileType" minOccurs="0" maxOccurs="unbounded" />
    </xs:sequence>
    <xs:attribute name="timestamp" type="xs:dateTime" use="required">
      <xs:annotation>
        <xs:documentation>
          ISO 8601 timestamp of when the review was completed (window closed).
        </xs:documentation>
      </xs:annotation>
    </xs:attribute>
    <xs:attribute name="git-diff-args" type="xs:string" use="optional">
      <xs:annotation>
        <xs:documentation>
          The git diff arguments that were passed to self-review on the CLI.
          Example: "--staged", "main..feature-branch", "HEAD~3".
          Present only when reviewing a git diff.
        </xs:documentation>
      </xs:annotation>
    </xs:attribute>
    <xs:attribute name="repository" type="xs:string" use="optional">
      <xs:annotation>
        <xs:documentation>
          Absolute path to the repository root where self-review was invoked.
          Present only when reviewing a git diff.
        </xs:documentation>
      </xs:annotation>
    </xs:attribute>
    <xs:attribute name="source-path" type="xs:string" use="optional">
      <xs:annotation>
        <xs:documentation>
          Absolute path to the directory being reviewed.
          Present only when reviewing a directory (non-git mode).
        </xs:documentation>
      </xs:annotation>
    </xs:attribute>
    <xs:attribute name="remote-url" type="xs:string" use="optional">
      <xs:annotation>
        <xs:documentation>
          URL of the remote pull/merge request this review was taken
          against. Example: "https://github.com/owner/repo/pull/42".
          Present only when reviewing a remote PR/MR.

          The remote-* attributes form a third source shape alongside
          git-diff-args/repository (local git diff) and source-path
          (directory review). The three shapes are mutually exclusive;
          XSD 1.0 cannot express that constraint, so it is enforced by
          the application.
        </xs:documentation>
      </xs:annotation>
    </xs:attribute>
    <xs:attribute name="remote-base-sha" type="xs:string" use="optional">
      <xs:annotation>
        <xs:documentation>
          Commit SHA the remote diff was computed from (the base of the
          PR/MR at fetch time). Together with remote-head-sha it pins the
          review to the exact diff it was written against, so a consumer
          can detect drift when the remote branch moves.
          Present only when reviewing a remote PR/MR.
        </xs:documentation>
      </xs:annotation>
    </xs:attribute>
    <xs:attribute name="remote-head-sha" type="xs:string" use="optional">
      <xs:annotation>
        <xs:documentation>
          Commit SHA of the head of the remote PR/MR branch at fetch time.
          See remote-base-sha for how the pair supports drift detection.
          Present only when reviewing a remote PR/MR.
        </xs:documentation>
      </xs:annotation>
    </xs:attribute>
    <xs:attribute name="remote-forge" type="sr:RemoteForgeEnum" use="optional">
      <xs:annotation>
        <xs:documentation>
          Which forge hosts the remote PR/MR. Names the id space of the
          remote-id attributes on comments and replies, and selects the
          API machinery a future posting feature would use.
          Present only when reviewing a remote PR/MR.
        </xs:documentation>
      </xs:annotation>
    </xs:attribute>
  </xs:complexType>

  <xs:complexType name="FileType">
    <xs:annotation>
      <xs:documentation>
        Represents a single file in the diff. Files with no comments
        appear as empty elements. The path is relative to the repository root.
      </xs:documentation>
    </xs:annotation>
    <xs:sequence>
      <xs:element name="comment" type="sr:CommentType" minOccurs="0" maxOccurs="unbounded" />
    </xs:sequence>
    <xs:attribute name="path" type="xs:string" use="required">
      <xs:annotation>
        <xs:documentation>
          File path relative to the repository root. For renamed files,
          this is the new path.
        </xs:documentation>
      </xs:annotation>
    </xs:attribute>
    <xs:attribute name="change-type" type="sr:ChangeTypeEnum" use="required">
      <xs:annotation>
        <xs:documentation>
          The type of change: added, modified, deleted, renamed, or copied.
        </xs:documentation>
      </xs:annotation>
    </xs:attribute>
    <xs:attribute name="viewed" type="xs:boolean" use="required">
      <xs:annotation>
        <xs:documentation>
          Whether the reviewer marked this file as reviewed.
          true = the reviewer looked at this file.
          false = the reviewer did not mark this file as viewed.
          This helps an AI agent distinguish "reviewed with no comments"
          from "not yet reviewed."
        </xs:documentation>
      </xs:annotation>
    </xs:attribute>
  </xs:complexType>

  <xs:complexType name="CommentType">
    <xs:annotation>
      <xs:documentation>
        A comment in a file element. Three forms:

        1. File-level comment: no line attributes present.
           Applies to the file as a whole.

        2. Comment on new/added/context lines: new-line-start and
           new-line-end are present. These reference line numbers in the
           post-change version of the file.

        3. Comment on old/deleted lines: old-line-start and old-line-end
           are present. These reference line numbers in the pre-change
           version of the file.

        For single-line comments, start and end are equal.
        Exactly one pair (old or new) should be present for line-level
        comments. Both pairs absent = file-level comment.

        The category child says what kind of finding this is. The severity
        and confidence attributes say how much weight to put on it: severity
        is how consequential the finding is if it is real, confidence is how
        sure the author is that it is real. They are independent, and an
        automated consumer is expected to threshold on both.

        A comment directly under the review root is a
        ReviewLevelCommentType instead, with no line attributes and no
        suggestion.
      </xs:documentation>
    </xs:annotation>
    <xs:sequence>
      <xs:group ref="sr:CommentBodyAndCategoryGroup" />
      <xs:element name="suggestion" type="sr:SuggestionType" minOccurs="0">
        <xs:annotation>
          <xs:documentation>
            Optional code replacement proposal. When present, the AI agent
            should replace the original-code with the proposed-code at the
            referenced line range.
          </xs:documentation>
        </xs:annotation>
      </xs:element>
      <xs:group ref="sr:CommentAttachmentsAndRepliesGroup" />
    </xs:sequence>
    <xs:attribute name="old-line-start" type="xs:positiveInteger" use="optional">
      <xs:annotation>
        <xs:documentation>
          Start line number in the pre-change (old) version of the file.
          Use for comments on deleted lines.
        </xs:documentation>
      </xs:annotation>
    </xs:attribute>
    <xs:attribute name="old-line-end" type="xs:positiveInteger" use="optional">
      <xs:annotation>
        <xs:documentation>
          End line number (inclusive) in the pre-change (old) version.
          Must be >= old-line-start when both are present.
        </xs:documentation>
      </xs:annotation>
    </xs:attribute>
    <xs:attribute name="new-line-start" type="xs:positiveInteger" use="optional">
      <xs:annotation>
        <xs:documentation>
          Start line number in the post-change (new) version of the file.
          Use for comments on added or context (unchanged) lines.
        </xs:documentation>
      </xs:annotation>
    </xs:attribute>
    <xs:attribute name="new-line-end" type="xs:positiveInteger" use="optional">
      <xs:annotation>
        <xs:documentation>
          End line number (inclusive) in the post-change (new) version.
          Must be >= new-line-start when both are present.
        </xs:documentation>
      </xs:annotation>
    </xs:attribute>
    <xs:attributeGroup ref="sr:CommentMetadataAttributeGroup" />
  </xs:complexType>

  <xs:complexType name="ReviewLevelCommentType">
    <xs:annotation>
      <xs:documentation>
        A review-level comment: a direct child of the review root, before
        every file element. It holds feedback about the change as a whole,
        or about code that the diff does not touch.

        It has the same body, category, attachments, replies and optional
        author, severity, confidence and remote-id as a comment in a file
        (see CommentType), with two differences:

        1. It has no line attributes, because it is not anchored to a file
           or a line. To point at a location outside the diff, name it in
           the body as plain text, for example "utils/retry.ts:40".

        2. It has no suggestion, because a suggestion replaces code at an
           anchored line range. A proposed change goes in the body as a
           fenced code block.
      </xs:documentation>
    </xs:annotation>
    <xs:sequence>
      <xs:group ref="sr:CommentBodyAndCategoryGroup" />
      <xs:group ref="sr:CommentAttachmentsAndRepliesGroup" />
    </xs:sequence>
    <xs:attributeGroup ref="sr:CommentMetadataAttributeGroup" />
  </xs:complexType>

  <xs:complexType name="ReplyType">
    <xs:annotation>
      <xs:documentation>
        A reply to a review comment. Replies turn a finding into a
        conversation: the comment asserts something, a reply answers it, a
        later reply answers that.

        Four rules govern replies. Only the first is beyond what XSD 1.0
        can express, and it is enforced by the application and by the
        skills that author these documents. Rules 2 to 4 are enforced by
        the content model below; they are spelled out anyway, because the
        reason for a constraint is what an author needs in order to write
        a good reply, and a validator only ever reports the constraint:

        1. Replies are ordered. Document order is conversation order, and
           it is the only ordering signal. There are no timestamps and no
           identifiers: the earlier reply is the earlier turn.

        2. Replies are flat. A reply is never nested inside another reply.
           A reply that addresses an earlier reply says so in its body.

        3. A reply carries no thresholding metadata. There is no category,
           no severity and no confidence on a reply. Those are properties
           of the finding, and the finding is the root comment, whose
           severity and confidence govern the whole thread.

        4. A reply carries no suggestion. A concrete counter-proposal goes
           in the reply body as a fenced code block. Allowing a suggestion
           on both the root and a reply would force every consumer to
           invent its own precedence rule.

        When a machine consumes a thread, the last human turn is the
        tie-breaker over any earlier machine assertion.
      </xs:documentation>
    </xs:annotation>
    <xs:sequence>
      <xs:element name="body" type="xs:string">
        <xs:annotation>
          <xs:documentation>
            The reply text. May contain markdown formatting, including
            fenced code blocks, which is where a counter-proposal goes
            since replies carry no suggestion element.
          </xs:documentation>
        </xs:annotation>
      </xs:element>
      <xs:element name="attachment" type="sr:AttachmentType" minOccurs="0" maxOccurs="unbounded">
        <xs:annotation>
          <xs:documentation>
            Optional image attachment, identical in form and semantics to
            a comment attachment. The path attribute references an image
            file stored in the .self-review-assets/ directory alongside
            the XML output.
          </xs:documentation>
        </xs:annotation>
      </xs:element>
    </xs:sequence>
    <xs:attribute name="author" type="xs:string" use="optional">
      <xs:annotation>
        <xs:documentation>
          The author of this reply, with the same semantics as
          CommentType/@author. When present, the reply was generated by a
          bot or LLM (e.g., "Claude Opus 5"). When absent, the reply is
          the human reviewer's.
        </xs:documentation>
      </xs:annotation>
    </xs:attribute>
    <xs:attribute name="remote-id" type="xs:string" use="optional">
      <xs:annotation>
        <xs:documentation>
          Identifier of the remote comment this reply was fetched from,
          with the same semantics as CommentType/@remote-id: an id in the
          forge's own id space, kept for provenance and for a future
          posting feature. Absent on replies authored locally.

          A remote-id is not an ordering signal. Document order remains
          conversation order, exactly as rule 1 above states.
        </xs:documentation>
      </xs:annotation>
    </xs:attribute>
  </xs:complexType>

  <xs:complexType name="SuggestionType">
    <xs:annotation>
      <xs:documentation>
        A code replacement proposal. The original-code is the literal text
        currently at the referenced lines. The proposed-code is what the
        reviewer suggests it should be replaced with. The AI agent can apply
        this by performing a text substitution.
      </xs:documentation>
    </xs:annotation>
    <xs:sequence>
      <xs:element name="original-code" type="xs:string">
        <xs:annotation>
          <xs:documentation>
            The existing code at the referenced line range, copied verbatim
            from the diff. Used by the AI agent to locate the replacement
            target via text matching.
          </xs:documentation>
        </xs:annotation>
      </xs:element>
      <xs:element name="proposed-code" type="xs:string">
        <xs:annotation>
          <xs:documentation>
            The replacement code proposed by the reviewer. The AI agent
            should substitute original-code with this text.
          </xs:documentation>
        </xs:annotation>
      </xs:element>
    </xs:sequence>
  </xs:complexType>

  <xs:complexType name="AttachmentType">
    <xs:annotation>
      <xs:documentation>
        Reference to an image file attached to a review comment. The file is stored
        alongside the XML output in the .self-review-assets/ directory.
      </xs:documentation>
    </xs:annotation>
    <xs:attribute name="path" type="xs:string" use="required">
      <xs:annotation>
        <xs:documentation>Relative path from the XML file to the image file.</xs:documentation>
      </xs:annotation>
    </xs:attribute>
    <xs:attribute name="media-type" type="xs:string" use="required">
      <xs:annotation>
        <xs:documentation>MIME type of the image (e.g., image/png, image/jpeg).</xs:documentation>
      </xs:annotation>
    </xs:attribute>
  </xs:complexType>

  <!-- ===== Groups shared by CommentType and ReviewLevelCommentType ===== -->

  <xs:group name="CommentBodyAndCategoryGroup">
    <xs:annotation>
      <xs:documentation>
        The first two children of every comment, in this order.
      </xs:documentation>
    </xs:annotation>
    <xs:sequence>
      <xs:element name="body" type="xs:string">
        <xs:annotation>
          <xs:documentation>
            The comment text. May contain markdown formatting.
          </xs:documentation>
        </xs:annotation>
      </xs:element>
      <xs:element name="category" type="xs:string">
        <xs:annotation>
          <xs:documentation>
            Required category tag for this comment (e.g., "bug", "style",
            "nit", "question", "security"). Categories are defined in the
            project-level .self-review.yaml configuration. Every comment
            must have a category to help AI agents prioritize and triage
            feedback.
          </xs:documentation>
        </xs:annotation>
      </xs:element>
    </xs:sequence>
  </xs:group>

  <xs:group name="CommentAttachmentsAndRepliesGroup">
    <xs:annotation>
      <xs:documentation>
        The last children of every comment, in this order: attachments,
        then replies.
      </xs:documentation>
    </xs:annotation>
    <xs:sequence>
      <xs:element name="attachment" type="sr:AttachmentType" minOccurs="0" maxOccurs="unbounded">
        <xs:annotation>
          <xs:documentation>
            Optional image attachment. The path attribute references an image file
            stored in the .self-review-assets/ directory alongside the XML output.
          </xs:documentation>
        </xs:annotation>
      </xs:element>
      <xs:element name="reply" type="sr:ReplyType" minOccurs="0" maxOccurs="unbounded">
        <xs:annotation>
          <xs:documentation>
            Optional ordered list of replies to this comment. The comment
            itself is the root of the thread; each reply is a later turn in
            the conversation about it.
          </xs:documentation>
        </xs:annotation>
      </xs:element>
    </xs:sequence>
  </xs:group>

  <xs:attributeGroup name="CommentMetadataAttributeGroup">
    <xs:annotation>
      <xs:documentation>
        The optional attributes of every comment, with or without a line
        anchor.
      </xs:documentation>
    </xs:annotation>
    <xs:attribute name="author" type="xs:string" use="optional">
      <xs:annotation>
        <xs:documentation>
          The author of this comment. When present, indicates the comment
          was generated by a bot or LLM (e.g., "Claude Sonnet 4.6").
          When absent, the comment is assumed to be authored by the human
          reviewer.
        </xs:documentation>
      </xs:annotation>
    </xs:attribute>
    <xs:attribute name="severity" type="sr:SeverityEnum" use="optional">
      <xs:annotation>
        <xs:documentation>
          How consequential this finding is if it turns out to be real.
          Judge the impact of the problem, not how confident you are that
          the problem exists, and not how much work the fix is.

          This attribute has no schema default on purpose. When it is
          absent, a consumer must treat the comment as falling below any
          severity floor it applies, i.e. absent never satisfies a
          threshold. Comments written by a human in the self-review UI
          normally carry no severity.
        </xs:documentation>
      </xs:annotation>
    </xs:attribute>
    <xs:attribute name="confidence" type="sr:ConfidenceEnum" use="optional">
      <xs:annotation>
        <xs:documentation>
          How sure the author is that this finding is real, i.e. that it
          describes an actual defect in the code as written rather than a
          hypothetical one.

          Confidence is about the evidence, not about how strongly the
          comment is worded. A finding whose argument depends on a
          constraint that is not visible in the diff, on a caller that was
          not read, or on a failure scenario that was imagined rather than
          traced, is low confidence however plausible its prose sounds.
          LLM reviewers systematically overstate certainty here; a
          consumer thresholding on this attribute is relying on it being
          lowered honestly.

          This attribute has no schema default on purpose. When it is
          absent, a consumer must treat the comment as falling below any
          confidence floor it applies, i.e. absent never satisfies a
          threshold.
        </xs:documentation>
      </xs:annotation>
    </xs:attribute>
    <xs:attribute name="remote-id" type="xs:string" use="optional">
      <xs:annotation>
        <xs:documentation>
          Identifier of the remote discussion thread or comment this
          comment was fetched from, in the id space of the forge named by
          remote-forge on the review root. Provenance and forward
          machinery: it lets a consumer trace the finding back to its
          origin, and a future posting feature reply to the existing
          thread instead of opening a new one. Absent on comments
          authored locally.
        </xs:documentation>
      </xs:annotation>
    </xs:attribute>
  </xs:attributeGroup>

  <!-- ===== Simple types ===== -->

  <xs:simpleType name="ChangeTypeEnum">
    <xs:annotation>
      <xs:documentation>
        The type of change a file underwent in the diff.
      </xs:documentation>
    </xs:annotation>
    <xs:restriction base="xs:string">
      <xs:enumeration value="added">
        <xs:annotation>
          <xs:documentation>New file that did not exist before.</xs:documentation>
        </xs:annotation>
      </xs:enumeration>
      <xs:enumeration value="modified">
        <xs:annotation>
          <xs:documentation>Existing file with content changes.</xs:documentation>
        </xs:annotation>
      </xs:enumeration>
      <xs:enumeration value="deleted">
        <xs:annotation>
          <xs:documentation>File was removed.</xs:documentation>
        </xs:annotation>
      </xs:enumeration>
      <xs:enumeration value="renamed">
        <xs:annotation>
          <xs:documentation>File was moved or renamed, with or without content changes.</xs:documentation>
        </xs:annotation>
      </xs:enumeration>
      <xs:enumeration value="copied">
        <xs:annotation>
          <xs:documentation>File was copied from another path (git copy detection), with or without content changes.</xs:documentation>
        </xs:annotation>
      </xs:enumeration>
    </xs:restriction>
  </xs:simpleType>

  <xs:simpleType name="SeverityEnum">
    <xs:annotation>
      <xs:documentation>
        How consequential a finding is if it is real. Ordered from most to
        least consequential: critical, major, minor, info.
      </xs:documentation>
    </xs:annotation>
    <xs:restriction base="xs:string">
      <xs:enumeration value="critical">
        <xs:annotation>
          <xs:documentation>
            Causes data loss, a security hole, or a crash or corruption on a
            path that real usage reaches. Shipping this is not acceptable.
          </xs:documentation>
        </xs:annotation>
      </xs:enumeration>
      <xs:enumeration value="major">
        <xs:annotation>
          <xs:documentation>
            Produces wrong behaviour, or breaks a documented contract, on a
            path that real usage reaches. The code does not do what it is
            supposed to do, but nothing is destroyed and there is no security
            impact.
          </xs:documentation>
        </xs:annotation>
      </xs:enumeration>
      <xs:enumeration value="minor">
        <xs:annotation>
          <xs:documentation>
            Real but bounded: a mishandled edge case that is unlikely to be
            hit, a missing test, a leak of something cheap, or a maintenance
            hazard that will cost time later. Behaviour is correct today.
          </xs:documentation>
        </xs:annotation>
      </xs:enumeration>
      <xs:enumeration value="info">
        <xs:annotation>
          <xs:documentation>
            No defect. Style, naming, phrasing, a question for the author, or
            a note recorded for context. Nothing is wrong if this is never
            acted on.
          </xs:documentation>
        </xs:annotation>
      </xs:enumeration>
    </xs:restriction>
  </xs:simpleType>

  <xs:simpleType name="ConfidenceEnum">
    <xs:annotation>
      <xs:documentation>
        How sure the author is that a finding is real. Ordered from most to
        least sure: high, medium, low.
      </xs:documentation>
    </xs:annotation>
    <xs:restriction base="xs:string">
      <xs:enumeration value="high">
        <xs:annotation>
          <xs:documentation>
            The evidence is in the code that was read. The failure can be
            traced from the diff itself, and no assumption about unseen code,
            unseen callers, or unstated requirements is needed to reach it.
          </xs:documentation>
        </xs:annotation>
      </xs:enumeration>
      <xs:enumeration value="medium">
        <xs:annotation>
          <xs:documentation>
            Likely real, but it rests on one assumption that was not verified,
            such as how a caller behaves, what a dependency guarantees, or
            what the intended requirement was. Stating that assumption in the
            body is expected at this level.
          </xs:documentation>
        </xs:annotation>
      </xs:enumeration>
      <xs:enumeration value="low">
        <xs:annotation>
          <xs:documentation>
            Speculative. The failure scenario was imagined rather than traced,
            or the finding depends on a constraint the author invented, or the
            author could not tell intent from the code. Worth a human's eyes,
            not worth acting on unattended.
          </xs:documentation>
        </xs:annotation>
      </xs:enumeration>
    </xs:restriction>
  </xs:simpleType>

  <xs:simpleType name="RemoteForgeEnum">
    <xs:annotation>
      <xs:documentation>
        The forge hosting a remote pull/merge request.
      </xs:documentation>
    </xs:annotation>
    <xs:restriction base="xs:string">
      <xs:enumeration value="github">
        <xs:annotation>
          <xs:documentation>A GitHub pull request.</xs:documentation>
        </xs:annotation>
      </xs:enumeration>
      <xs:enumeration value="gitlab">
        <xs:annotation>
          <xs:documentation>A GitLab merge request.</xs:documentation>
        </xs:annotation>
      </xs:enumeration>
    </xs:restriction>
  </xs:simpleType>

</xs:schema>`;
