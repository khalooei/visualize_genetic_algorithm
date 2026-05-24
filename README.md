<div align="center">

# visualize-genetic-algorithm

**شبیه‌ساز تعاملی و چندزبانه برای آموزش الگوریتم ژنتیک — از OneMax تا TSP**

[![Stack](https://img.shields.io/badge/Stack-Plotly%20%2B%20KaTeX%20%2B%20FastAPI-38bdf8?style=flat-square)](https://fastapi.tiangolo.com/)
[![License](https://img.shields.io/badge/License-MIT-0d9488?style=flat-square)](LICENSE)

[**پرش به العربية**](#النسخة-العربية-rtl) · [**Jump to English**](#english-version-ltr)

</div>

---

## نسخهٔ فارسی (RTL)

### معرفی

این برنامه برای **آموزش بصری الگوریتم ژنتیک (GA)** طراحی شده است: جمعیت، برازندگی، انتخاب تورنمنتی، تقاطع، جهش، نخبه‌گذاری و پیشرفت نسل‌به‌نسل — با **انیمیشن**، **نمودار برازندگی** و **فرمول‌های LaTeX** در سایدبار.

رابط کاربری **سه‌زبانه** (فارسی، عربی، انگلیسی) و تم **شب / روز** دارد؛ هم‌سبک با [visualize-optimization](https://github.com/khalooei/visualize-optimization).

### مسائل (از ساده به سخت)

| مسئله | کدگذاری | هدف آموزشی |
|--------|---------|------------|
| **OneMax** | بیت‌رشته | بیشینه‌سازی؛ تقاطع یک‌نقطه‌ای و جهش بیت |
| **Sphere ۲بعدی** | باینری → \((x,y)\) | کمینه‌سازی روی منظرهٔ کانتور؛ decode و جمعیت روی صفحه |
| **کوله‌پشتی ۰/۱** | باینری | انتخاب اقلام؛ جریمهٔ وزن اضافه |
| **TSP** | جایگشت | تور شهرها؛ تقاطع **OX** و جهش swap |

### قابلیت‌ها

- کنترل **اندازهٔ جمعیت**، **p_c**، **p_m**، **تورنمنت**، **نخبه‌گذاری**، بذره
- دکمه‌های **یک نسل**، **پخش خودکار**، **اجرای کامل**
- نمایش **بهترین / میانگین / بدترین** برازندگی در هر نسل
- **جدول برترین افراد** و جزئیات آخرین تقاطع/جهش
- نوار مراحل: مقداردهی → ارزیابی → … → جایگزینی
- ماتریس بیت (OneMax / Knapsack) برای درک جمعیت

### اجرای محلی

```powershell
cd visualize_genetic_algorithm
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python -m uvicorn main:app --reload --host 127.0.0.1 --port 8001
```

مرورگر: **`http://127.0.0.1:8001`**

### GitHub Pages

پوشهٔ [`docs/`](docs/) شامل نسخهٔ استاتیک است. **Settings → Pages → GitHub Actions** یا **Deploy from branch → `/docs`**.

---

## النسخة العربية (RTL)

محاكي تفاعلي للخوارزمية الجينية بثلاث لغات (عربي، فارسي، إنجليزي). يعرض مسائل من **OneMax** إلى **TSP** مع رسوم اللياقة وصيغ LaTeX في الشريط الجانبي.

```bash
pip install -r requirements.txt
python -m uvicorn main:app --reload --port 8001
```

---

## English version (LTR)

Interactive **genetic algorithm teaching lab**: population genetics operators, fitness curves (Plotly), problem-specific views, KaTeX formulas in the sidebar, trilingual UI, dark/light theme.

**Problems:** OneMax → 2D Sphere → 0/1 Knapsack → TSP (OX crossover).

```bash
pip install -r requirements.txt
python -m uvicorn main:app --reload --port 8001
```

Open **`http://127.0.0.1:8001`**. Static build lives in `docs/` for GitHub Pages.

---

## Author

**Mohammad Khalooei** — khalooei@aut.ac.ir

Related: [visualize-optimization](https://github.com/khalooei/visualize-optimization)
