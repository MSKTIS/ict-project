# 備品管理システム

## 使用パッケージ
- Apache (httpd)
- MySQL
- python

## 使用Pythonライブラリ
- Flask
- Gunicorn
- mysql-connector-python


```sh
ict_project
├── backend
│   ├── app.py
│   ├── database.py
│   └── requirements.txt
├── config
│   ├── apache
│   │   └── flask.conf
│   └── Gunicorn
│       └── flask.service
├── database
│   └── init.sql
├── frontend
├── README.md
└── 実行手順.md
```

```sh
frontend
├── static
│   ├── css
│   │   └── style.css
│   └── js
│       ├── common.js           # 共通処理（サイドバー権限制御・モーダル・通知・仮データ管理）
│       ├── login.js            # SC-01
│       ├── inventory.js        # SC-02
│       ├── register.js         # SC-03
│       ├── detail.js           # SC-04
│       ├── history.js          # SC-05 
│       ├── deleted.js          # SC-06 
│       └── users.js            # SC-07 
└── templates
    ├── base.html               # 共通レイアウト・固定サイドバー・共通確認モーダル
    ├── login.html              # SC-01 ログイン画面
    ├── inventory.html          # SC-02 在庫一覧画面
    ├── register.html           # SC-03 商品新規登録画面
    ├── detail.html             # SC-04 商品詳細・編集・入出庫画面
    ├── history.html            # SC-05 操作履歴画面
    ├── deleted.html            # SC-06 削除済み商品画面
    └── users.html              # SC-07 ユーザー管理・アカウント作成画面
```
```
inventory_system/
├── templates/                  # Flask（Jinja2）連携用HTMLテンプレート
│   ├── base.html               # 共通レイアウト・固定サイドバー・共通確認モーダル
│   ├── login.html              # SC-01 ログイン画面
│   ├── inventory.html          # SC-02 在庫一覧画面
│   ├── register.html           # SC-03 商品新規登録画面
│   ├── detail.html             # SC-04 商品詳細・編集・入出庫画面
│   ├── history.html            # SC-05 履歴（入出庫・操作履歴統合）画面
│   ├── deleted.html            # SC-06 削除済み商品画面
│   └── users.html              # SC-07 ユーザー管理・アカウント作成画面
├── static/
│   ├── css/
│   │   └── style.css           # 全7画面共通スタイルシート
│   └── js/
│       ├── common.js           # 共通処理（サイドバー権限制御・モーダル・通知・仮データ管理）
│       ├── login.js            # SC-01 ログイン画面処理
│       ├── inventory.js        # SC-02 在庫一覧画面処理
│       ├── register.js         # SC-03 商品新規登録画面処理
│       ├── detail.js           # SC-04 商品詳細・編集・入出庫画面処理
│       ├── history.js          # SC-05 履歴画面処理
│       ├── deleted.js          # SC-06 削除済み商品画面処理
│       └── users.js            # SC-07 ユーザー管理画面処理
```