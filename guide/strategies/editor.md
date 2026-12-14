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

Save sends the hash of the source you opened. If another editor saved first, the server returns HTTP 409. Copy your draft before reloading and compare it with the latest source. The server also rejects edits from a client that cannot preserve both legs of a paired strategy. See [Position plans](../architecture/core-and-strategies.md#position-plans) for migration rules.
