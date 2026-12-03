from functools import wraps
import re
import database as db
from flask import Flask, jsonify, redirect, render_template, request, session, url_for
from werkzeug.security import check_password_hash, generate_password_hash

# frontendフォルダ内のtemplatesとstaticを指定
app = Flask(
    __name__,
    template_folder="../frontend/templates",
    static_folder="../frontend/static",
)
app.secret_key = "your-secret-key-change-this"


# ==========================================
# 権限チェック用デコレータ
# ==========================================
def login_required(f):

  @wraps(f)
  def decorated(*args, **kwargs):
    if "user_id" not in session:
      if request.path.startswith("/api/"):
        return jsonify({"message": "ログインが必要です"}), 401
      return redirect(url_for("page_login"))
    return f(*args, **kwargs)

  return decorated


def admin_required(f):

  @wraps(f)
  def decorated(*args, **kwargs):
    if "user_id" not in session:
      if request.path.startswith("/api/"):
        return jsonify({"message": "ログインが必要です"}), 401
      return redirect(url_for("page_login"))
    if not session.get("is_administrator"):
      if request.path.startswith("/api/"):
        return jsonify({"message": "管理者権限がありません"}), 403
      return redirect(url_for("page_inventory"))
    return f(*args, **kwargs)

  return decorated


# ==========================================
# HTML画面ルーティング (SC-01 〜 SC-08)
# ==========================================
@app.route("/")
def index():
  return redirect(
      url_for("page_inventory" if "user_id" in session else "page_login")
  )


@app.route("/login")
def page_login():
  return render_template("login.html")  # SC-01


@app.route("/inventory")
@login_required
def page_inventory():
  return render_template("inventory.html", user=session)  # SC-02


@app.route("/stationery/new")
@admin_required
def page_new_stationery():
  next_code = db.getNextManagementCode()
  return render_template(
      "stationery_new.html", user=session, next_code=next_code
  )  # SC-03


@app.route("/stationery/<int:item_id>")
@login_required
def page_detail_stationery(item_id):
  return render_template(
      "stationery_detail.html", user=session, item_id=item_id
  )  # SC-04


@app.route("/history/stock")
@login_required
def page_stock_history():
  return render_template("history_stock.html", user=session)  # SC-05


@app.route("/history/operation")
@admin_required
def page_operation_history():
  return render_template("history_operation.html", user=session)  # SC-06


@app.route("/stationery/deleted")
@admin_required
def page_deleted_stationery():
  return render_template("stationery_deleted.html", user=session)  # SC-07


@app.route("/users")
@admin_required
def page_users():
  return render_template("users.html", user=session)  # SC-08


# ==========================================
# 認証 API (SC-01)
# ==========================================
@app.route("/api/login", methods=["POST"])
def api_login():
  data = request.get_json() or {}
  email = data.get("email", "").strip()
  password = data.get("password", "")

  user = db.getUserByEmail(email)
  if (
      not user
      or not user["is_active"]
      or not check_password_hash(user["password"], password)
  ):
    return (
        jsonify({"message": "メールアドレスまたはパスワードが正しくありません"}),
        401,
    )

  session["user_id"] = user["id"]
  session["user_name"] = user["name"]
  session["is_administrator"] = bool(user["is_administrator"])
  return jsonify({"status": "ok"})


@app.route("/api/logout", methods=["POST"])
def api_logout():
  session.clear()
  return jsonify({"status": "ok"})


# ==========================================
# 文房具・在庫 API (SC-02, SC-03, SC-04, SC-07)
# ==========================================
@app.route("/api/stationery", methods=["GET"])
@login_required
def api_get_stationery():
  return jsonify(db.getStationery())


@app.route("/api/stationery/<int:item_id>", methods=["GET"])
@login_required
def api_get_stationery_detail(item_id):
  item = db.getStationeryById(item_id)
  if not item or item["deleted_at"] is not None:
    return jsonify({"message": "商品が見つかりません"}), 404
  return jsonify(item)


@app.route("/api/stationery", methods=["POST"])
@admin_required
def api_create_stationery():
  data = request.get_json() or {}
  try:
    mgmt_code = data.get("management_code", "").strip()
    name = data.get("name", "").strip()
    price = int(data.get("price"))
    stock = int(data.get("stock"))
    warning_stock = int(data.get("warning_stock", 5))

    if not mgmt_code or not name or price < 0 or stock < 0 or warning_stock < 0:
      return jsonify({"message": "入力内容に不備があります"}), 400

    val = (
        mgmt_code,
        data.get("maker_name", "").strip() or None,
        name,
        data.get("product_code", "").strip() or None,
        price,
        stock,
        warning_stock,
        data.get("category", "").strip() or "未分類",
    )
    db.setStationery(val, session["user_id"])
    next_code = db.getNextManagementCode()
    return (
        jsonify({
            "message": f"商品を登録しました ({mgmt_code})",
            "next_code": next_code,
        }),
        201,
    )
  except ValueError:
    return jsonify({"message": "数値項目には整数を入力してください"}), 400
  except Exception as e:
    if "Duplicate entry" in str(e):
      return (
          jsonify({"message": "この管理番号または商品は既に登録されています"}),
          409,
      )
    return jsonify({"message": "登録処理に失敗しました"}), 500


@app.route("/api/stationery/<int:item_id>", methods=["PUT"])
@admin_required
def api_update_stationery(item_id):
  data = request.get_json() or {}
  try:
    val = (
        data["management_code"].strip(),
        data.get("maker_name", "").strip() or None,
        data["name"].strip(),
        data.get("product_code", "").strip() or None,
        int(data["price"]),
        int(data.get("warning_stock", 5)),
        data.get("category", "").strip() or "未分類",
    )
    db.updateStationery(item_id, val, session["user_id"])
    return jsonify({"message": "商品情報を更新しました"})
  except Exception as e:
    return jsonify({"message": str(e)}), 400


@app.route("/api/stationery/<int:item_id>/stock", methods=["POST"])
@login_required
def api_update_stock(item_id):
  data = request.get_json() or {}
  operation = data.get("operation")
  try:
    quantity = int(data.get("quantity", 0))
  except (TypeError, ValueError):
    return jsonify({"message": "1以上の整数を入力してください"}), 400

  if quantity <= 0:
    return jsonify({"message": "1以上の整数を入力してください"}), 400

  if operation == "入庫" and not session.get("is_administrator"):
    return jsonify({"message": "入庫操作は管理者のみ実行できます"}), 403

  try:
    after_stock = db.updateStock(
        item_id, session["user_id"], operation, quantity
    )
    return jsonify(
        {"message": f"{operation}が完了しました", "stock": after_stock}
    )
  except ValueError as e:
    return jsonify({"message": str(e)}), 400


@app.route("/api/stationery/<int:item_id>", methods=["DELETE"])
@admin_required
def api_delete_stationery(item_id):
  db.deleteStationery(item_id, session["user_id"])
  return jsonify({"message": "商品を削除しました"})


@app.route("/api/stationery/deleted", methods=["GET"])
@admin_required
def api_deleted_stationery():
  return jsonify(db.getDeletedStationery())


@app.route("/api/stationery/<int:item_id>/restore", methods=["POST"])
@admin_required
def api_restore_stationery(item_id):
  try:
    db.restoreStationery(item_id, session["user_id"])
    return jsonify({"message": "商品を復元しました"})
  except ValueError as e:
    return jsonify({"message": str(e)}), 409

@app.route("/api/stationery/<int:item_id>/purge", methods=["DELETE"])
@admin_required
def api_purge_stationery(item_id):
  try:
    db.purgeStationery(item_id, session["user_id"])
    return jsonify({"message": "商品を完全削除しました"})
  except ValueError as e:
    return jsonify({"message": str(e)}), 404


# ==========================================
# 履歴 API (SC-05, SC-06)
# ==========================================
@app.route("/api/history/stock", methods=["GET"])
@login_required
def api_stock_history():
  target_user_id = (
      None if session.get("is_administrator") else session["user_id"]
  )
  return jsonify(db.getHistory(target_user_id))
@app.route("/api/history", methods=["GET"])
@login_required
def api_unified_history():
  items = db.getAllUnifiedHistory(
      user_id=session["user_id"],
      is_admin=session.get("is_administrator", False),
  )
  return jsonify(items)

@app.route("/api/history/operation", methods=["GET"])
@admin_required
def api_operation_history():
  return jsonify(db.getOperationHistory())

                
