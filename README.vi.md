# Hệ thống Máy học Hỗ trợ Chẩn đoán Bệnh Thận Mãn tính (CKD)

[English](README.md) | **Tiếng Việt**

Ứng dụng máy học đầu-cuối (end-to-end) hỗ trợ sàng lọc và phát hiện sớm nguy cơ **Bệnh thận mãn tính (*Chronic Kidney Disease* — CKD)** dựa trên 24 chỉ số xét nghiệm sinh hóa máu, nước tiểu và tiền sử lâm sàng từ bộ dữ liệu Kaggle / UCI (*400 bệnh án*), tích hợp giao diện web lâm sàng (CDSS) và mô-đun **Explainable AI (XAI)**.

> [!NOTE]
> Hệ thống chỉ mang tính chất nghiên cứu, minh họa kỹ thuật và hỗ trợ tham khảo — không thay thế chẩn đoán hay chỉ định điều trị từ bác sĩ chuyên khoa.

---

## Tính năng chính

- **Kiến trúc 3 tầng (3-Tier Architecture):** Tách biệt rõ ràng giữa tầng dữ liệu (`src/data_loader.py`), tầng logic mô hình & XAI (`src/model_logic.py`, `src/xai_explainer.py`) và tầng trình bày/API Flask (`src/app.py`, `templates/`, `static/`).
- **Pipeline tiền xử lý chống rò rỉ dữ liệu (*Data Leakage*):** Đóng gói nguyên khối `ColumnTransformer` (`SimpleImputer` theo Median/Mode, `StandardScaler`, `OneHotEncoder`) cùng `RandomForestClassifier` thành tệp duy nhất `models/kidney_disease_pipeline.joblib`.
- **So sánh & tối ưu 6 mô hình học máy:** Thực nghiệm đối chiếu RF, SVM (RBF), Logistic Regression, Decision Tree, Gaussian Naïve Bayes và k-NN; tinh chỉnh siêu tham số bằng `GridSearchCV` kết hợp `5-Fold Stratified Cross-Validation`.
- **Giao diện Web Lâm sàng (Flask CDSS):**
  - Biểu mẫu nhập đầy đủ **24 thông số cận lâm sàng** chia theo 3 nhóm trực quan và danh sách ca bệnh mẫu.
  - **Đồng hồ đo nguy cơ CKD (Half-Gauge Chart)** hiển thị xác suất động.
  - **Biểu đồ Radar sinh hóa** đối chiếu 6 chỉ số cốt lõi với ngưỡng tham chiếu.
  - **Trung tâm phân tích trực quan** với biểu đồ so sánh mô hình, Feature Importance, ROC Curves, Confusion Matrix, PCA kèm chế độ phóng to (Lightbox).
  - Hỗ trợ xem và in phiếu kết quả khám theo khổ A4.
- **Explainable AI (Clinical XAI):**
  - Giải thích kết quả theo 3 cấp độ lâm sàng (màng lọc cầu thận, tốc độ lọc eGFR, biến chứng toàn thân).
  - Diễn giải từng bước công thức **eGFR (MDRD)** và thanh đo trọng số tác động của từng chỉ số (*Feature Impact*).
  - Bảng đối chiếu tự động 24 chỉ số của bệnh nhân với khoảng tham chiếu bình thường (KDIGO 2024) kèm thanh **Bullet Range Bar**.
- **Dataset Explorer (400 bản ghi):** Tìm kiếm, lọc theo nhãn (`CKD` / `NotCKD`), phân trang và nạp nhanh từng ca bệnh để dự đoán trực tiếp.
- **Gợi ý chăm sóc tham khảo:** Đề xuất hướng theo dõi, chế độ dinh dưỡng và nhóm thuốc tham chiếu theo ngưỡng KDIGO.
- **Kiểm thử tự động:** Gồm 17 unit tests bao phủ tiền xử lý, chỉ số mô hình, XAI, stress test API và khoảng tham chiếu lâm sàng.

---

## Công nghệ sử dụng

- **Ngôn ngữ:** Python >= 3.10 (khuyến nghị 3.11 hoặc 3.13)
- **Machine Learning & Dữ liệu:** `numpy`, `pandas`, `scikit-learn`, `joblib`
- **Trực quan hóa:** `matplotlib`, `seaborn`, `Chart.js`
- **Web Backend & Frontend:** `Flask`, HTML/CSS/JavaScript
- **Notebook & Tải dữ liệu dự phòng:** `ipython`, `notebook`, `kagglehub`

---

## Dữ liệu & Tiền xử lý

- **Nguồn dữ liệu:** Kaggle / UCI Machine Learning Repository (`akshayksingh/kidney-disease-dataset`), lưu cục bộ tại `data/kidney_disease.csv`.
- **Quy mô:** `400` mẫu (`320` train / `80` test), `24` đặc trưng gốc (`11` biến số, `13` biến phân loại) → `35` chiều đặc trưng sau mã hóa.
- **Làm sạch & kiểm toán dữ liệu:**
  - Loại bỏ cột định danh `id` và chuẩn hóa các ký tự nhiễu (`\t`, `?`).
  - `0` dòng trùng lặp, `0` cột hằng số.
  - Xử lý `1.012 / 9.600` ô dữ liệu thiếu (`10.54%`) trải trên `24` cột bằng `SimpleImputer` khớp hoàn toàn trên tập huấn luyện.

---

## Kết quả thực nghiệm

Đánh giá trên tập kiểm thử độc lập (`80` mẫu gồm `30` ca `NotCKD` và `50` ca `CKD`):

| Mô hình | Accuracy | Precision | Recall | F1-Score | ROC-AUC | Ghi chú |
| :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| **Gaussian Naïve Bayes** | 100.00% | 100.00% | **100.00%** | 100.00% | 1.0000 | Phân tách tốt trên tập test (giả định độc lập mạnh) |
| **SVM (RBF Kernel)** | 98.75% | 100.00% | **98.00%** | 98.99% | 0.9993 | `FP = 0`, `FN = 1` |
| **Logistic Regression** | 97.50% | 100.00% | **96.00%** | 97.96% | 0.9987 | Hệ số tường minh, suy luận nhanh |
| **Random Forest (Triển khai)** | 96.25% | 97.96% | **96.00%** | 96.97% | 0.9980 | **Ổn định trên CV, hỗ trợ giải thích XAI** |
| **Decision Tree (CART)** | 95.00% | 97.92% | **94.00%** | 95.92% | 0.9687 | Dễ diễn giải dạng cây, `FN = 3` |
| **k-NN (`k = 5`)** | 92.50% | 100.00% | **88.00%** | 93.62% | 0.9887 | Nhạy cảm với không gian 35 chiều |

> [!IMPORTANT]
> Trong sàng lọc y tế, **Recall** (độ nhạy) được ưu tiên hàng đầu nhằm hạn chế bỏ sót ca bệnh (*False Negative*).

### Thông số mô hình triển khai (`RandomForestClassifier`)
- **Siêu tham số tối ưu:** `criterion="entropy"`, `n_estimators=100`, `max_depth=5`, `min_samples_split=6`, `min_samples_leaf=3`, `random_state=42`
- **Ma trận nhầm lẫn trên tập test:** `TP = 48`, `TN = 29`, `FP = 1`, `FN = 2`
- **5-Fold Stratified Cross-Validation:**
  - Recall: `98.50% ± 1.22%`
  - Accuracy: `97.81% ± 0.77%`
  - ROC-AUC: `0.9988 ± 0.0012`
- **Top 5 đặc trưng quan trọng nhất:** `hemo` (`22.45%`), `pcv` (`20.22%`), `sc` (`9.51%`), `htn_yes` (`7.98%`), `rc` (`7.75%`)
- **Phân tích PCA:** `19 / 35` thành phần chính giữ được `95.26%` phương sai tích lũy (`PC1 = 31.18%`, `PC2 = 10.69%`).

*(Chi tiết thông số lưu tại [models/model_metadata.json](models/model_metadata.json).)*

---

## Cấu trúc thư mục

```text
.
├── data/
│   └── kidney_disease.csv                 # Bộ dữ liệu CKD gốc (400 bản ghi)
├── models/
│   ├── kidney_disease_pipeline.joblib     # Pipeline tiền xử lý + Random Forest
│   └── model_metadata.json                # Siêu tham số & kết quả đánh giá
├── notebooks/
│   └── Kidney_Disease_EDA_and_Modeling.ipynb  # Notebook EDA, huấn luyện & trực quan hóa
├── OutputForProject/
│   └── MLOutput/                          # 10 biểu đồ phân tích & đánh giá mô hình
├── src/
│   ├── app.py                             # Máy chủ Flask & REST API
│   ├── config.py                          # Cấu hình đường dẫn, đặc trưng, ngưỡng sinh lý
│   ├── data_loader.py                     # Nạp, làm sạch & chia tách dữ liệu
│   ├── model_logic.py                     # Huấn luyện, lưu/nạp pipeline & dự đoán
│   └── xai_explainer.py                   # Mô-đun giải thích XAI & tính eGFR
├── static/                                # CSS, JavaScript, Chart.js & hình ảnh biểu đồ
├── templates/
│   └── index.html                         # Giao diện web chính
├── test/
│   ├── MainTest_0_Preprocess.py
│   ├── MainTest_1_ModelMetrics.py
│   ├── MainTest_2_XAI_Explain.py
│   ├── MainTest_3_StressTest.py
│   └── MainTest_4_ClinicalBenchmarks.py
├── requirements.txt
├── README.md                              # Tài liệu tiếng Anh
└── README.vi.md                           # Tài liệu tiếng Việt
```

---

## Cài đặt & Khởi chạy

### 1. Tạo môi trường ảo và cài thư viện

Yêu cầu Python >= 3.10.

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

### 2. Chạy ứng dụng Web

```bash
python src/app.py
```

Mở trình duyệt tại: **http://127.0.0.1:5000** (hoặc `http://localhost:5000`).

> Nếu tệp mô hình trong `models/` chưa tồn tại, ứng dụng sẽ tự động huấn luyện lại từ `data/kidney_disease.csv`. Nếu thiếu dữ liệu cục bộ, hệ thống có thể tải qua `kagglehub` (cần kết nối Internet).

### 3. Mở Notebook phân tích

```bash
python -m notebook notebooks/Kidney_Disease_EDA_and_Modeling.ipynb
```

### 4. Chạy bộ kiểm thử tự động (17 unit tests)

```bash
python -B -m unittest discover -s test -p "MainTest_*.py" -v
```

---

## API Endpoints

| Phương thức | Đường dẫn | Mô tả |
| :---: | :--- | :--- |
| `GET` | `/` | Giao diện web chẩn đoán CKD |
| `GET` | `/api/health` | Kiểm tra trạng thái máy chủ và mô hình |
| `GET` | `/api/benchmarks` | Trả về bảng khoảng tham chiếu sinh lý của 24 chỉ số |
| `GET` | `/api/dataset` | Trả về dữ liệu 400 ca bệnh; hỗ trợ `classification` (`all`, `ckd`, `notckd`), `search`, `page`, `page_size` (`all` hoặc số nguyên) |
| `POST` | `/api/predict` | Nhận JSON chứa các chỉ số lâm sàng, trả về kết quả chẩn đoán, xác suất và giải thích XAI |
