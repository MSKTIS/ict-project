from flask import Flask, jsonify, render_template, request
import database as db

app = Flask(__name__)


# HTML画面を返すルート
@app.route("/")
def index():
  return render_template("index.html")


# 一覧取得 (GET)
@app.route("/api/stationery", methods=["GET"])
def api_get_stationery():
  items = db.getStationery()
  return jsonify(items)


# 新規登録 (POST)
@app.route("/api/stationery", methods=["POST"])
def api_add_stationery():
  data = request.get_json()
  val = (
      data["maker_name"],
      data["name"],
      data["product_code"],
      int(data["price"]),
      int(data["stock"]),
      data["category"],
  )
  db.setStationery(val)
  return jsonify({"status": "ok"}), 201


# 削除 (DELETE)
@app.route("/api/stationery/<int:item_id>", methods=["DELETE"])
def api_delete_stationery(item_id):
  db.deleteStationery(item_id)
  return jsonify({"status": "deleted"})
