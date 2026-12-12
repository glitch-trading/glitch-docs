---
title: "Proprietary automated market makers"
description: "Understand sampled quotes from pools whose public interface does not expose a depth curve."
order: 180
---

# Proprietary automated market makers

A proprietary automated market maker (pAMM) can be observed through a
quote interface at specified inputs. Each result describes one side,
input, output and sampled state. Report quote failures at their original
sizes. A ladder of sampled results gives no continuous depth curve.

Markets lists no pAMM venues. Use the standalone
[configured EVM quoters](evm-quoters.md) to sample one block of exact-input
quotes and optional swap logs.
