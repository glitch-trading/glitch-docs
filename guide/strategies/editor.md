---
title: Strategy editor
description: Edit Python source, inspect syntax problems and choose the saved version for a trial.
order: 40
---

# Strategy editor

Open a strategy and choose **Code** to edit its source. **Blocks** shows the [trading diagram](blocks.md). In **Split View**, hover over a block or select it to highlight the matching Python. You can edit either pane. The editor suggests names from the [strategy context](python-api.md#strategy-context) and fields such as `batch.candles[0].close`. The editor flags import statements and blocks saving until you remove them. The worker checks the full program independently before execution.

| Action | Control |
| --- | --- |
| Find text or replace it in editable source | **Find / Replace** |
| Show completions on demand | **Commands** → **Show completions** |
| Search editor commands | Ctrl/⌘ Shift P |
| Save an edited version | Ctrl/⌘ S or **Save version** |

Edits are a local draft until you save. **Discard draft** restores the current saved source after confirmation. The template buttons in the editor's top bar replace the source, after confirmation when there is a draft. **Backtest** is marked coming soon. A read-only starter has no editable draft.

**Versions** shows shortened source hashes and marks the current version. Select an older version to configure a backtest using it. The editor displays source only for the current version. When the draft is dirty, backtests still use the selected saved version.
