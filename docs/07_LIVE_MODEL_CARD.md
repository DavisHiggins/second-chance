# Model card: the live SecondChance model (ShelterBuddy feeds)

Format follows Mitchell et al., "Model Cards for Model Reporting", FAT\* 2019.

This card describes the model the website actually serves. It is **not** the
model in [`01_MODEL_CARD.md`](01_MODEL_CARD.md): that card documents the archive
study, trained on the legacy Austin system's episodes from October 2013 to March
2022. Austin moved to ShelterBuddy in May 2025, with new field names, category
vocabularies and animal-ID namespace, so the archive model cannot score the
current feed. The live model below was trained from scratch on the current feed.

Every number here is read from the committed artifact
[`web/src/data/model/model.json`](../web/src/data/model/model.json), version
`sc-sb-2026-11-24-v1`. The website's *How it works* page reads the same file, so
after a retrain the page and the artifact are the source of truth and this card
should be refreshed from them.

| | |
|---|---|
| **Model version** | `sc-sb-2026-11-24-v1` |
| **Trained** | 24 November 2026, by `analysis/20_train_shelterbuddy.py` |
| **Feature transform** | `sb-features-2` |
| **Random seed** | 20260902 |
| **Owner** | Davis Higgins, DTSC 3601, University of North Carolina at Charlotte |
| **Licence** | MIT for the code. Source data is public domain (City of Austin). |

---

## 1. Model details

**What it is.** Two calibrated binary classifiers, one per target, each a
LightGBM gradient-boosted tree ensemble followed by an isotonic calibration map.

| Target | Predicts |
|---|---|
| `long_stay_60d` | P(the animal is still in the shelter 60 days after intake) |
| `adopted_within_30d` | P(the animal is adopted within 30 days of intake) |

**How it predicts.** For an animal in the shelter, the web server derives 71
intake-time features (section 3), walks every exported tree to sum the leaf
values, applies the logistic function, then maps the raw score through the
isotonic calibration. All of this happens in TypeScript
(`web/src/lib/model/evaluator.ts`) from the JSON tree dump, with no Python at
request time. The training script also writes 200 golden vectors (real rows and
the probabilities Python computed for them), and `web/tests/model-parity.test.ts`
fails the build if TypeScript disagrees with Python by more than 1e-9.

**Hyperparameters.** Chosen per target on the validation block (section 4).

| Setting | `long_stay_60d` | `adopted_within_30d` |
|---|---|---|
| Learning rate | 0.08 | 0.04 |
| Maximum depth / leaves | 4 / 7 | 4 / 7 |
| Trees kept (early stopped, ceiling 600) | 144 | 101 |
| Early stopping patience | 40 rounds | 40 rounds |
| Fixed: min samples per leaf, subsample, column sample, L2 | 60, 0.85, 0.7, 5.0 | 60, 0.85, 0.7, 5.0 |

**Calibration.** Isotonic regression fitted on the validation block only.

---

## 2. Intended use

**For.** Ordering a shelter's outreach queue: which animals currently in care are
most likely to wait more than 60 days, so that marketing, foster and transfer
effort reaches them early. The probabilities are calibrated so that "0.2" can be
read as roughly one in five.

**Not for.** Deciding which animals receive care, euthanasia or transfer
decisions, ranking animals by worth, or use at any shelter other than Austin
Animal Center without retraining and re-evaluating there.

---

## 3. Training data and features

**Source.** City of Austin open data, ShelterBuddy intakes (`pyqf-r2dc`) and
outcomes (`gsvs-ypi7`), retrieved 24 November 2026: 19,852 intake rows and
20,227 outcome rows. Each intake is paired with the outcome that names it; joins
that could only be made within a 36 hour tolerance are marked ambiguous and
excluded. Only cats and dogs are modelled.

**Labels.** A label is left missing until it is observable, never set to 0.
`long_stay_60d` is 1 if the stay lasted more than 60 days or is still open past
60 days. `adopted_within_30d` is 1 if an adoption closed the stay within 30 days.

**Temporal split.** Never random. The blocks are anchored on the last outcome in
the feed (24 November 2026) and the test block stops 60 days, the longest label
horizon, before it. Every row in every block therefore carries both labels, and
`check_no_censoring` fails the run if one does not.

| Block | Intakes | Stays |
|---|---|---|
| Train | 4 May 2025 to 24 March 2026 | 9,727 |
| Validation | 24 March 2026 to 22 June 2026 | 3,581 |
| Test | 22 June 2026 to 25 September 2026 | 3,417 |
| Held out (inside the 60 day label horizon) | after 25 September 2026 | 2,010 |

**Features (71), all known at intake.**

* 13 numeric: age at intake, whether an age was recorded, already altered,
  intake month, weekday and hour, month as sine and cosine, mixed breed, black
  in coat, shelter census at intake, intakes in the previous 7 days, prior
  intakes of the same animal.
* 56 indicators: species, and the most common levels of breed (25), intake
  reason (12), intake condition, sex and recorded type. The levels are counted
  on the **training block only**, so the validation and test months play no part
  in deciding which columns exist.
* 2 breed history lookups, learned from the training block only:
  `breed_hist_adoption_rate`, the share of earlier stays of the same breed
  adopted within 30 days, and `breed_hist_days_to_adoption`, the mean days from
  intake to adoption for that breed. Breeds with fewer than 10 training stays use
  the shelter-wide figure, and every breed's figure is shrunk toward it by 20
  pseudo-stays. Training rows are encoded out of fold (5 folds), so no row's own
  outcome is part of its feature. The tables travel inside the artifact and the
  web runtime looks them up exactly as training did.

---

## 4. Model selection

Nine LightGBM configurations per target, learning rate {0.02, 0.04, 0.08}
crossed with depth and leaves {(4, 7), (6, 15), (8, 31)}, each early stopped on
the validation block and compared by validation ROC AUC. The previous fixed
configuration (0.04, depth 6, 15 leaves) is one of the nine. The test block is
not consulted until the winner is fixed. Every configuration's validation AUC,
log loss and kept tree count is stored under `targets.<target>.tuning` in the
artifact.

| Target | Previous configuration, validation AUC | Chosen configuration, validation AUC |
|---|---|---|
| `long_stay_60d` | 0.765 | 0.768 |
| `adopted_within_30d` | 0.815 | 0.822 |

---

## 5. Performance on the held-out test block (after calibration)

| Metric | `long_stay_60d` | `adopted_within_30d` |
|---|---|---|
| Stays | 3,417 | 3,417 |
| Positive rate | 10.4% | 33.6% |
| ROC AUC | 0.720 | 0.803 |
| PR AUC | 0.332 | 0.613 |
| Brier score | 0.081 | 0.170 |
| Expected calibration error | 0.027 | 0.048 |
| Calibration slope | 0.69 | 0.87 |
| Precision in the top 50 | 0.68 | 0.82 |
| Lift in the top 50 | 6.56x | 2.44x |

The validation block's long-stay positive rate is 10.6%, against 10.4% on test.
Before the test block was moved clear of the label horizon these were 11.9% and
6.5%, because recent long stays still in the shelter were dropped from test, and
the reported test lift was inflated accordingly. Validation figures are not
quoted as evidence: the calibrator was fitted on that block, so its near-zero
calibration error there is expected.

---

## 6. Performance by group

Reported on the test block for species, life stage, sex, intake condition,
individual breed (every breed with at least 30 test stays), breed structure and
coat colour. The full table is in the artifact under `targets.<target>.subgroups`
and on the website's *Who it works for* section. Selected long-stay results:

| Group | Stays | Positive rate | ROC AUC |
|---|---|---|---|
| Dogs | 1,228 | 15.6% | 0.81 |
| Cats | 2,189 | 7.4% | 0.62 |
| Female | 1,461 | 11.2% | 0.65 |
| Male | 1,545 | 12.2% | 0.72 |
| Domestic Shorthair | 2,038 | 7.6% | 0.62 |
| American Pit Bull Terrier | 163 | 12.3% | 0.74 |
| Labrador Retriever | 126 | 14.3% | 0.77 |

The model ranks long stays among cats markedly worse than among dogs, and that
gap is carried by Domestic Shorthair, which is most of the cats. Groups under 30
stays are not reported, and no uncertainty interval is attached to the
subgroup figures, so a small gap is not evidence of fairness and a large gap in a
group of 40 is not proof of a problem.

---

## 7. Limitations

* **One shelter, one system, eighteen months.** The training data covers May 2025
  onward only. The model has not seen a full second year of seasonality.
* **What it cannot see.** Behaviour, temperament, photographs and listing quality
  are among the strongest reasons an animal waits, and none of them is in the
  feed.
* **Animals that arrived dead.** Stays with intake condition "Dead" are still in
  training and evaluation; they are not adoption candidates.
* **Shared validation block.** Early stopping, the configuration search and the
  calibrator all use the validation block. The test block is untouched by all
  three, which is why only test figures are reported as performance.
* **Retraining moves the numbers.** The blocks are anchored on the newest data,
  so each retrain evaluates on a newer window. Compare versions on their own
  test blocks, not against this card.

---

## 8. Reproducing

```powershell
.venv/Scripts/python.exe analysis/20_train_shelterbuddy.py
cd web; npm test
```

The script fetches both feeds, rebuilds the artifact and the golden vectors, and
prints the split, the chosen configuration and the test metrics. The web tests
then confirm that TypeScript reproduces the Python probabilities and that the
test block ends a full label horizon before the data was retrieved.
