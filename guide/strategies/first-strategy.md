---
title: First strategy
description: Change the hourly momentum lookback and save a second version.
order: 3
---

# First strategy

Start from the **Hourly momentum** template. It goes long when the candle that just closed is above the one before it and stays flat otherwise.

1. Open **Strategies**, choose **Hourly momentum** under **Template**, enter a name and click **Create strategy**. The builder opens on the new strategy. To return to it later, open the strategy's **Code** tab and click **Open builder**.
2. Select **Code** in the builder view. The template source is three lines.

   ```python
   trigger("candle", "1h", 1)
   long = candle.close > candles[i - 1].close
   target = 1 if long and not short else -1 if short and not long else 0
   ```

3. Change the lookback to two candles. The third argument of `trigger` is the number of earlier events the strategy needs, so raise it with the offset. Edit the first two lines.

   ```python
   trigger("candle", "1h", 2)
   long = candle.close > candles[i - 2].close
   ```

4. Click **Save version** or press Ctrl/⌘ S. The editor reports `Saved version` and the first 12 characters of the new hash. The button stays disabled until the source changes.
5. Go back to the strategy and open its **Code** tab. **Versions** lists both hashes and marks the new one **Current**.

For hourly closes of 100, 103 and 102, the first version is flat at the third close because 102 is below 103. The revised version signals long because 102 is above 100. It skips the first two candles, which have too little history for the two-hour comparison. Leaving the warmup at 1 while reading `candles[i - 2]` would make the second event compare a candle with itself, so change both numbers together.

Backtests are marked **Coming soon** in this version of the dashboard, and the **Backtest** button in the builder is disabled. Saving a version records no attempt, so the trial count **N** on the **Evidence** tab does not change. A host with the sandbox runner can replay either version over events, as the [Python strategy API](python-api.md#event-inputs) describes.
