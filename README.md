<div align="center">

# visualize-genetic-algorithm

**شبیه‌ساز تعاملی و چندزبانه برای آموزش الگوریتم ژنتیک — از OneMax تا TSP**

[![GitHub](https://img.shields.io/badge/GitHub-khalooei%2Fvisualize_genetical_gorithm-1c2533?style=flat-square&logo=github)](https://github.com/khalooei/visualize_genetical_gorithm)
[![License](https://img.shields.io/badge/License-MIT-0d9488?style=flat-square)](LICENSE)
[![Stack](https://img.shields.io/badge/Stack-Plotly%20%2B%20KaTeX-38bdf8?style=flat-square)](https://plotly.com/)

[![Demo](https://img.shields.io/badge/Demo-GitHub%20Pages-0d9488?style=for-the-badge)](https://khalooei.github.io/visualize_genetical_gorithm/)

[**العربية**](#العربية) · [**English**](#english)

</div>

---

## فارسی

شبیه‌ساز **الگوریتم ژنتیک** با رابط **فارسی / عربی / انگلیسی**: جمعیت، انتخاب تورنمنتی، تقاطع، جهش، نخبه‌گذاری، نمودار برازندگی و فرمول در سایدبار. هم‌سبک با [visualize-optimization](https://github.com/khalooei/visualize-optimization).

| مسئله | سطح |
|--------|-----|
| OneMax | ساده |
| Sphere ۲بعدی | متوسط |
| کوله‌پشتی ۰/۱ | متوسط |
| TSP | سخت |

**نسخهٔ زنده:** https://khalooei.github.io/visualize_genetical_gorithm/ — فقط مرورگر؛ بدون Python.

```powershell
git clone https://github.com/khalooei/visualize_genetical_gorithm.git
cd visualize_genetical_gorithm
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python -m uvicorn main:app --reload --host 127.0.0.1 --port 8001
```

---

## العربية

محاكي تفاعلي للخوارزمية الجينية (ثلاث لغات) من **OneMax** إلى **TSP**.

**العرض المباشر:** https://khalooei.github.io/visualize_genetical_gorithm/

```bash
pip install -r requirements.txt
python -m uvicorn main:app --reload --port 8001
```

---

## English

Interactive **genetic algorithm** teaching lab (Persian / Arabic / English): OneMax → Sphere → Knapsack → TSP.

**Live demo:** https://khalooei.github.io/visualize_genetical_gorithm/

```bash
pip install -r requirements.txt
python -m uvicorn main:app --reload --port 8001
```

---

**Mohammad Khalooei** · khalooei@aut.ac.ir · [visualize-optimization](https://github.com/khalooei/visualize-optimization)
