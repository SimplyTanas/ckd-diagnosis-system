# Chronic Kidney Disease (CKD) Diagnosis Support System

**English** | [Tiếng Việt](README.vi.md)

An end-to-end machine learning application for screening and early risk detection of **Chronic Kidney Disease (CKD)** using 24 blood biochemistry, urinalysis, and clinical history features from the Kaggle / UCI dataset (*400 records*), bundled with a Flask clinical decision support web interface (CDSS) and an **Explainable AI (XAI)** module.

> [!NOTE]
> This project is intended strictly for research, technical demonstration, and informational reference — it does not replace diagnosis or treatment advice from a qualified healthcare professional.

---

## Key Features

- **3-Tier Architecture:** Clean separation between the data layer (`src/data_loader.py`), model & XAI logic layer (`src/model_logic.py`, `src/xai_explainer.py`), and presentation/API layer (`src/app.py`, `templates/`, `static/`).
- **Leakage-Free Preprocessing Pipeline:** Self-contained `ColumnTransformer` (`SimpleImputer` with median/mode strategies, `StandardScaler`, `OneHotEncoder`) bundled with `RandomForestClassifier` into a single artifact: `models/kidney_disease_pipeline.joblib`.
- **6-Model Comparison & Tuning:** Benchmarks Random Forest, SVM (RBF), Logistic Regression, Decision Tree, Gaussian Naïve Bayes, and k-NN; tunes hyperparameters using `GridSearchCV` with `5-Fold Stratified Cross-Validation`.
- **Clinical Web Interface (Flask CDSS):**
  - Input form for all **24 clinical parameters** organized into 3 logical groups, plus quick-load sample cases.
  - **CKD Risk Half-Gauge Chart** displaying dynamic probability output.
  - **Biomarker Radar Chart** comparing 6 core indicators against reference thresholds.
  - **Visual Analytics Hub** showcasing model comparison, feature importance, ROC curves, confusion matrix, and PCA plots with lightbox zoom.
  - Printable A4-formatted summary report view.
- **Explainable AI (Clinical XAI):**
  - 3-level clinical reasoning (glomerular filtration barrier, eGFR filtration rate, systemic complications).
  - Step-by-step **eGFR (MDRD)** calculation walkthrough and per-feature impact indicators.
  - Automated comparison of all 24 patient biomarkers against normal physiological reference ranges (KDIGO 2024) with **Bullet Range Bars**.
- **Dataset Explorer (400 records):** Search, filter by class (`CKD` / `NotCKD`), paginate, and load any record directly for instant prediction.
- **Reference Care Guidance:** Suggests monitoring, dietary adjustments, and reference medication classes aligned with KDIGO thresholds.
- **Automated Testing:** 17 unit tests covering preprocessing, model metrics, XAI explanations, API stress tests, and clinical benchmark definitions.

---

## Tech Stack

- **Language:** Python >= 3.10 (3.11 or 3.13 recommended)
- **Machine Learning & Data:** `numpy`, `pandas`, `scikit-learn`, `joblib`
- **Visualization:** `matplotlib`, `seaborn`, `Chart.js`
- **Web Backend & Frontend:** `Flask`, HTML/CSS/JavaScript
- **Notebook & Fallback Data Download:** `ipython`, `notebook`, `kagglehub`

---

## Dataset & Preprocessing

- **Source:** Kaggle / UCI Machine Learning Repository (`akshayksingh/kidney-disease-dataset`), stored locally at `data/kidney_disease.csv`.
- **Size:** `400` records (`320` train / `80` test), `24` raw features (`11` numerical, `13` categorical) → `35` encoded features.
- **Cleaning & Data Audit:**
  - Dropped identifier column `id` and normalized noisy tokens (`\t`, `?`).
  - `0` duplicate rows, `0` constant columns.
  - Imputed `1,012 / 9,600` missing cells (`10.54%`) across `24` columns using `SimpleImputer` fitted strictly on the training split.

---

## Experimental Results

Evaluated on the held-out test set (`80` samples: `30` `NotCKD`, `50` `CKD`):

| Model | Accuracy | Precision | Recall | F1-Score | ROC-AUC | Notes |
| :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| **Gaussian Naïve Bayes** | 100.00% | 100.00% | **100.00%** | 100.00% | 1.0000 | Clean split on test set (strong independence assumption) |
| **SVM (RBF Kernel)** | 98.75% | 100.00% | **98.00%** | 98.99% | 0.9993 | `FP = 0`, `FN = 1` |
| **Logistic Regression** | 97.50% | 100.00% | **96.00%** | 97.96% | 0.9987 | Interpretable coefficients, fast inference |
| **Random Forest (Deployed)** | 96.25% | 97.96% | **96.00%** | 96.97% | 0.9980 | **Stable across CV folds, supports XAI** |
| **Decision Tree (CART)** | 95.00% | 97.92% | **94.00%** | 95.92% | 0.9687 | Interpretable tree structure, `FN = 3` |
| **k-NN (`k = 5`)** | 92.50% | 100.00% | **88.00%** | 93.62% | 0.9887 | Sensitive to 35-dimensional distance dilution |

> [!IMPORTANT]
> In medical screening, **Recall** (sensitivity) is prioritized to minimize missed positive cases (*False Negatives*).

### Deployed Model Details (`RandomForestClassifier`)
- **Best Hyperparameters:** `criterion="entropy"`, `n_estimators=100`, `max_depth=5`, `min_samples_split=6`, `min_samples_leaf=3`, `random_state=42`
- **Test Confusion Matrix:** `TP = 48`, `TN = 29`, `FP = 1`, `FN = 2`
- **5-Fold Stratified Cross-Validation:**
  - Recall: `98.50% ± 1.22%`
  - Accuracy: `97.81% ± 0.77%`
  - ROC-AUC: `0.9988 ± 0.0012`
- **Top 5 Most Important Features:** `hemo` (`22.45%`), `pcv` (`20.22%`), `sc` (`9.51%`), `htn_yes` (`7.98%`), `rc` (`7.75%`)
- **PCA Analysis:** `19 / 35` principal components retain `95.26%` cumulative variance (`PC1 = 31.18%`, `PC2 = 10.69%`).

*(Full metadata stored in [models/model_metadata.json](models/model_metadata.json).)*

---

## Project Structure

```text
.
├── data/
│   └── kidney_disease.csv                 # Raw CKD dataset (400 records)
├── models/
│   ├── kidney_disease_pipeline.joblib     # Preprocessing + Random Forest pipeline
│   └── model_metadata.json                # Hyperparameters & evaluation metrics
├── notebooks/
│   └── Kidney_Disease_EDA_and_Modeling.ipynb  # EDA, training & visualization notebook
├── OutputForProject/
│   └── MLOutput/                          # 10 EDA & model evaluation plots
├── src/
│   ├── app.py                             # Flask server & REST API
│   ├── config.py                          # Paths, feature lists & clinical benchmarks
│   ├── data_loader.py                     # Loading, cleaning & train/test splitting
│   ├── model_logic.py                     # Training, persistence & inference logic
│   └── xai_explainer.py                   # XAI explanation & eGFR calculation
├── static/                                # CSS, JavaScript, Chart.js & chart images
├── templates/
│   └── index.html                         # Main web UI template
├── test/
│   ├── MainTest_0_Preprocess.py
│   ├── MainTest_1_ModelMetrics.py
│   ├── MainTest_2_XAI_Explain.py
│   ├── MainTest_3_StressTest.py
│   └── MainTest_4_ClinicalBenchmarks.py
├── requirements.txt
├── README.md                              # English README
└── README.vi.md                           # Vietnamese README
```

---

## Installation & Usage

### 1. Create a virtual environment and install dependencies

Requires Python >= 3.10.

**Windows (PowerShell):**
```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

**macOS / Linux:**
```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

### 2. Run the Web Application

```bash
python src/app.py
```

Open your browser at: **http://127.0.0.1:5000** (or `http://localhost:5000`).

> If the saved model file in `models/` is missing, the app automatically retrains from `data/kidney_disease.csv`. If the local CSV is absent, it can download the dataset via `kagglehub` (requires Internet access).

### 3. Open the Analysis Notebook

```bash
python -m notebook notebooks/Kidney_Disease_EDA_and_Modeling.ipynb
```

### 4. Run Automated Unit Tests (17 tests)

```bash
python -B -m unittest discover -s test -p "MainTest_*.py" -v
```

---

## API Endpoints

| Method | Path | Description |
| :---: | :--- | :--- |
| `GET` | `/` | CKD diagnosis web interface |
| `GET` | `/api/health` | Server health and model-loaded status |
| `GET` | `/api/benchmarks` | Normal physiological reference ranges for all 24 features |
| `GET` | `/api/dataset` | Returns the 400-record dataset; supports `classification` (`all`, `ckd`, `notckd`), `search`, `page`, and `page_size` (`all` or integer) |
| `POST` | `/api/predict` | Accepts clinical features as JSON and returns diagnosis, probability, and XAI explanations |
