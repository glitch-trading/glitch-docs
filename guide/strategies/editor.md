---
title: Strategy editor
description: Edit Python source, inspect syntax problems and save versions.
order: 40
---

# Strategy editor

Open a strategy, choose **Code** and click **Open builder**. The builder has three views. **Code** edits the source. **Blocks** shows the [trading diagram](blocks.md). In **Split View**, hover over a block or select it to highlight the matching Python. You can edit either pane. The editor suggests names from the [strategy context](python-api.md#strategy-context) and fields such as `batch.candles[0].close`. The editor flags import statements and blocks saving until you remove them. The worker checks the full program independently before execution.

| Action | Control |
| --- | --- |
| Find text or replace it in editable source | **Find / Replace** |
| Show completions on demand | **Commands** → **Show completions** |
| Search editor commands | Ctrl/⌘ Shift P |
| Save an edited version | Ctrl/⌘ S or **Save version** |

Edits are a local draft until you save. **Discard draft** restores the current saved source after confirmation. **Templates** in the top bar lists the starting sources. Choosing one replaces the source in the editor, and you save a version to keep it. A read-only starter has no editable draft.

Backtests are marked **Coming soon** in this version. The **Backtests** tab and the **Backtest** button in the builder are disabled, so saving a version starts no run and adds no trial.

**Versions** on the strategy's **Code** tab shows shortened source hashes and marks the current version. The editor displays source only for the current version.

## Version conflicts

[Web PR #22](https://github.com/glitch-trading/glitch-web/pull/22) proposes sending the opened source hash as `expected_version` on save. It keeps the local draft if a save fails. The response tells you which HTTP 409 occurred.

- **Stale version.** Core returns `expected_version: strategy changed, reload before saving`. After Web #22, reload and open **View local draft** to compare the earlier draft with the latest source. Copy the edits you want into the current version. **Discard earlier draft** removes that local copy. Tabs editing the same version share a draft, so changes in one tab can overwrite another tab's draft.
- **Missing position plan.** Core returns `position_plan: required when editing a planned revision`. Every revision with a saved plan requires a client that sends both the plan and the opened version. The dashboard editor sends only source and version. [Core PR #898](https://github.com/glitch-trading/glitch-core/pull/898) extends this restriction to migrated fixed-direction strategies, including single-leg plans, and paired directives. Reloading cannot resolve this error.

See [position plans](../architecture/core-and-strategies.md#position-plans) for the proposed migration rules.
