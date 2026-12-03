# site-visit-pdf

**現場紀錄** — 在裝置上組合現場相片與圖則，匯出 A4 PDF。

## 網站

正式站點由 GitHub Pages 提供，來源為 `main` 分支的 `/docs` 目錄：

<https://justinksw.github.io/site-visit-pdf/>

相片與圖則只留在瀏覽器記憶體，不會上傳。

## 本機預覽

```bash
cd docs && python3 -m http.server 8765
```

開啟 <http://127.0.0.1:8765/>。

## 設計來源

- [`briefs/brief-site-visit-pdf-v3.md`](briefs/brief-site-visit-pdf-v3.md) — 核心流程與字串（v3 鎖定稿）
- [`briefs/brief-site-visit-pdf-v5.md`](briefs/brief-site-visit-pdf-v5.md) — 匯出前檢閱列表（v5）