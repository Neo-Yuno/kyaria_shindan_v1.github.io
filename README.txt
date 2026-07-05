# なる時事 公開用ファイル

このフォルダ内のファイル一式を、そのまま静的サイトとして公開できます。

## 公開するファイル

- `index.html`
- `title.html`
- `quiz5.html`
- `quiz10.html`
- `news-quiz.js`
- `news-topics.js`

## おすすめ公開方法

### Netlify

1. Netlify の Sites 画面を開く
2. `public` フォルダをドラッグ&ドロップする
3. 発行された URL にアクセスする

### GitHub Pages

1. この `public` フォルダ内のファイルをリポジトリへ置く
2. GitHub Pages の公開元を設定する
3. `index.html` がトップページとして表示される

## 注意

ニュースは外部のRSS変換APIを使って取得しています。無料APIの状態によって、ニュース取得に失敗する場合があります。
