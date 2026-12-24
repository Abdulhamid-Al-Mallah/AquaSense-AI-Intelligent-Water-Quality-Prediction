# AquaSense AI: Live Demo Guide

Every result below was produced by the running app. Start the backend and frontend, then open http://localhost:3000.

## The percentage

Every valid sample gets a **Drinkability Score from 0% to 100%**:

`Score = (P(clean) x 1.0 + P(moderate) x 0.5 + P(polluted) x 0) x 100`

Example, Mountain Spring: 0.9896 x 1.0 + 0.0091 x 0.5 = **99.42%**.

The score alone gives Safe from 75%, Moderate from 40%, and Critical below 40%. An exceeded limit or an anomaly can make the status stricter, never milder.

## 1. Accounts

| Try this | Expected |
|---|---|
| Register with all fields empty | A red message under each field |
| Register with email `bad-email` and password `123` | Invalid email, and "at least 6 characters" |
| Register with correct details | Dashboard opens |
| Sign out, then log in with a wrong password | "Invalid email address or password." |

## 2. Manual entry (Lab & What-If Simulator)

**Execute Machine Learning Inference** only calculates. Nothing reaches the database until you press **Save Sample to Database**. Changing a value after the analysis disables Save until you analyze again.

First use the three presets in the dropdown: **Safe 99.42%**, **Moderate 49.93%**, **Critical 0%**.

Then load the **Clean Natural Spring Water** preset and type these values:

| Case | pH | Turb. | Temp | DO | BOD | Lead | Mercury | Arsenic | Expected |
|---|---|---|---|---|---|---|---|---|---|
| A. Clean | 7.4 | 1.2 | 19 | 7.8 | 1.4 | 0.002 | 0.0002 | 0.002 | 99.38% **Safe** |
| B. Acidic | 6.2 | 2 | 20 | 7.8 | 1.8 | 0.003 | 0.0003 | 0.003 | 60.63% **Moderate** |
| C. Cloudy | 7.4 | 7.5 | 20 | 7.8 | 1.8 | 0.003 | 0.0003 | 0.003 | 50.04% **Moderate** |
| D. Lead | 7.4 | 2 | 20 | 7.8 | 1.8 | 0.019 | 0.0003 | 0.003 | 3.23% **Critical** |
| E. Arsenic, high model score | 7.4 | 2 | 20 | 7.8 | 1.8 | 0.003 | 0.0003 | 0.05 | 87.72% **Critical** |
| F. Unusual combination | 8.4 | 0.6 | 15.5 | 9.8 | 1.1 | 0.0005 | 0.0001 | 0.0008 | 99.39% **Moderate + anomaly** |

Invalid input: set pH to `20` (the server rejects it), or leave a field empty (the browser blocks it).

## 3. What-If simulator

1. Run case **D**. Result: 3.23% Critical.
2. Move the **Lead Removal** slider down to about `0.0031`.
3. Click **Re-Simulate**. Result: about 99% **Safe**.
4. Simulations are never saved. **Save Sample** stores the original case D, not the simulated one.

## 4. Upload `demo_batch.csv` (18 rows)

Expected: **14 analyzed, 4 skipped, overall average 64.53%** (4 Safe, 7 Moderate, 3 Critical).

1. Choose the file. The table lists all 18 samples, 10 per page, with no percentages yet.
2. Press **Analyze Batch**. Each sample gets its percentage and status, plus the overall average.
3. Use **Next** to see page 2, and click a sample for its warnings and treatment.
4. Show that Audit Logs is still empty, or has only your manual samples.
5. Return, choose the file and analyze again, then press **Save 14 Samples to Database**.

| Row | Station | Shows | Expected |
|---|---|---|---|
| 1 | Mountain Spring | Clean water | 99.42% Safe |
| 2 | Central Reservoir | Clean water | 99.38% Safe |
| 3 | Treatment Plant | Clean water | 98.86% Safe |
| 4 | Metro River | Turbidity slightly high | 49.93% Moderate |
| 5 | Metro River | High turbidity | 50.04% Moderate |
| 6 | Old Mine Well | Acidic | 60.63% Moderate |
| 7 | Limestone Well | Alkaline | 99.45% Moderate |
| 8 | Metro River | Low oxygen | 99.26% Moderate |
| 9 | Metro River | High BOD | 48.67% Moderate |
| 10 | Central Reservoir | Hot water, warning only | 92.65% Safe |
| 11 | Old Mine Well | Lead | 3.23% Critical |
| 12 | Industrial Outflow | Mercury | 2.45% Critical |
| 13 | Industrial Outflow | Every limit exceeded + anomaly | 0% Critical |
| 14 | Central Reservoir | Anomaly with no limit exceeded | 99.39% Moderate |
| 15-18 | Bad Row | Missing lead, text value, pH 15, negative turbidity | Skipped |

Skipped rows appear in the table with the reason, and are not counted in the average.

## 5. Upload `demo_batch.json` (6 samples)

Expected: **5 analyzed, 1 skipped, overall average 60.26%** (1 Safe, 1 Moderate, 3 Critical). Press **Analyze Batch**, then **Save 5 Samples to Database**.

| # | Station | Shows | Expected |
|---|---|---|---|
| 1 | School Fountain | Clean water | 98.44% Safe |
| 2 | City Network | Within limits, but the model is cautious | 50.01% Moderate |
| 3 | Village Well | Arsenic overrides a high score | 87.72% Critical |
| 4 | Old Pipe Building | Lead just above the limit | 65.12% Critical |
| 5 | Sewage Leak Point | Sewage pattern | 0% Critical |
| 6 | Bad Sample | Arsenic missing | Skipped |

For a format error, type `hello` in the JSON box.

## 6. Dashboard and Audit Logs

- Dashboard: click **Sync Telemetry**. Counts, the trend from 15 December, the risk chart and the station chart all update.
- Audit Logs show 10 samples per page. Search `Metro`, filter by **Critical**, open a row for its warnings and treatment, open the printer icon, then delete one row.

## Likely questions

**Why is a 99% sample not Safe?** The percentage is the model's opinion. Exceeded safety limits and anomalies override it.

**Why is City Network Moderate when all limits pass?** The model learned stricter patterns from the dataset than the guideline limits. Only 6 of 1,000 training rows are clean, so it is cautious.

**Why keep the invalid rows out?** Reading a missing lead value as 0 would mean "no lead", which could mark unsafe water as safe.
