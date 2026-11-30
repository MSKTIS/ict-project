# 備品管理システム

## 使用パッケージ
- Apache (httpd)
- MySQL
- python

##　使用Pythonライブラリ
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
│   ├── static
│   │   ├── css
│   │   │   └── style.css
│   │   └── js
│   │       └── script.js
│   └── templates
│       └── index.html
├── README.md
└── 実行手順.md
```