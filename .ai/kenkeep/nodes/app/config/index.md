# kenkeep Index: app / config

↑ Parent: [app](../index.md)

> kenkeep navigation: the injected body above is the root index node, the top-level catalog of branches and root-level leaves. Do not expect the whole knowledge base here; descend on demand. Read the root index node, pick one or more branches whose intent and tags match your task (several branches can be relevant), and read those branch `index.md` nodes. Descend further only where the task needs it, opening only the leaves you have confirmed are relevant. Follow each leaf's `relates_to` and `depends_on` cross edges to reach related leaves in other branches. You decide how deep to go per branch.

> This index only orients you; leaves hold the durable guidance. Open at least one relevant leaf before acting.

## Subfolders
_None._

## Conventions (how we build)
- Open [**Apply config precedence: CLI > project YAML > user YAML > defaults**](practice-apply-config-precedence-cli-project-yaml-user-yaml-defaults.md) to learn about: CLI arguments, then .self-review.yaml, then the user config, then defaults; shallow per-key merge where arrays replace. #config #precedence

## Components (what exists)
- Open [**User and project YAML configuration**](map-user-and-project-yaml-configuration.md) to learn about: User config at ~/.config/self-review/config.yaml; project config at .self-review.yaml in the launch directory, trusted less. #config #yaml #config-files
- Open [**.self-review.yaml project config**](map-self-review-yaml-project-config.md) to learn about: Optional per-project YAML config defining critique categories and output-file path. #self-review #config
- Open [**self-review YAML configuration options**](map-self-review-yaml-configuration-options.md) to learn about: User (\`~/.config/self-review/config.yaml\`) and project (\`.self-review.yaml\`) configs control theme, diff view, categories, payload limits, and more. #config #yaml

## By topic

### #config
- Open [**Knowledge base configuration**](../../knowledge-base/structure/map-knowledge-base-config-locations.md) — config.yaml holds project settings, including harness-discriminated model choices.
- Open [**self-review YAML configuration options**](map-self-review-yaml-configuration-options.md) — User (\`~/.config/self-review/config.yaml\`) and project (\`.self-review.yaml\`) configs control theme, diff view, categories, payload limits, and more.
- Open [**Read kenkeep configuration before drafting bootstrap nodes**](../../knowledge-base/bootstrap/workflow/practice-honor-bootstrapmodel-name-from-kb-config-when-delegating-to-sub-agents.md) — Apply project preferences; bootstrapModel only selects the model of the launched harness.
### #yaml
- Open [**User and project YAML configuration**](map-user-and-project-yaml-configuration.md) — User config at ~/.config/self-review/config.yaml; project config at .self-review.yaml in the launch directory, trusted less.
- Open [**self-review YAML configuration options**](map-self-review-yaml-configuration-options.md) — User (\`~/.config/self-review/config.yaml\`) and project (\`.self-review.yaml\`) configs control theme, diff view, categories, payload limits, and more.
### #config-files
- Open [**User and project YAML configuration**](map-user-and-project-yaml-configuration.md) — User config at ~/.config/self-review/config.yaml; project config at .self-review.yaml in the launch directory, trusted less.
### #precedence
- Open [**Apply config precedence: CLI > project YAML > user YAML > defaults**](practice-apply-config-precedence-cli-project-yaml-user-yaml-defaults.md) — CLI arguments, then .self-review.yaml, then the user config, then defaults; shallow per-key merge where arrays replace.
### #self-review
- Open [**Set viewed="true" on every file in critique output**](../../skills/critique/output/practice-set-viewed-true-on-every-file-in-critique-output.md) — When generating review.xml from /self-review-critique, mark all files with viewed="true" since the assistant "viewed" them all.
- Open [**Validate generated review.xml against the XSD before finishing**](../../skills/critique/output/practice-validate-generated-review-xml-against-the-xsd-before-finishing.md) — Run xmllint against .agents/skills/self-review-apply/assets/self-review-v3.xsd after writing the file; fix and re-validate on failure.
- Open [**Validate XML output against the XSD before writing**](../../review-xml/schema/practice-validate-xml-output-against-the-xsd-before-writing.md) — A schema violation throws and nothing is written; a validator that fails to load only warns, and the XML is written without validation.