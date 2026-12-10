import re
from functools import wraps

from flask import Flask, jsonify, redirect, render_template, request, session, url_for
from werkzeug.security import check_password_hash, generate_password_hash

import database as db

app = Flask(
    __name__,
    template_folder="../frontend/templates",
    static_folder="../frontend/static",
)
app.secret_key = "your-secret-key-change-this"


# ==========================================
# 全テンプレート共通変数 (base.html の current_user 用)
# ==========================================
@app.context_processor
def inject_current_user():
    if "user_id" in session:
        return {
            "current_user": {
                "id": session["user_id"],
                "name": session.get("user_name", ""),
                "role": "admin" if session.get("is_administrator") else "user",
            }
        }
    return {"current_user": None}


# ==========================================
# 権限チェック用デコレータ
# ==========================================
def login_required(f):

    @wraps(f)
    def decorated(*args, **kwargs):
        if "user_id" not in session:
            if request.path.startswith("/api/"):
                return jsonify({"message": "ログインが必要です"}), 401
            return redirect(url_for("login"))
        return f(*args, **kwargs)

    return decorated


def admin_required(f):

    @wraps(f)
    def decorated(*args, **kwargs):
        if "user_id" not in session:
            if request.path.startswith("/api/"):
                return jsonify({"message": "ログインが必要です"}), 401
            return redirect(url_for("login"))
        if not session.get("is_administrator"):
            if request.path.startswith("/api/"):
                return jsonify({"message": "管理者権限がありません"}), 403
            return redirect(url_for("inventory"))
        return f(*args, **kwargs)

    return decorated


# ==========================================
# HTML画面ルーティング (base.html の url_for と完全一致)
# ==========================================
@app.route("/")
def index():
    return redirect(url_for("inventory" if "user_id" in session else "login"))


@app.route("/login")
def login():
    return render_template("login.html")


@app.route("/inventory")
@login_required
def inventory():
    return render_template("inventory.html")


@app.route("/register")
@admin_required
def register():
    next_code = db.getNextManagementCode()
    return render_template("register.html", next_code=next_code)


@app.route("/stationery/<int:item_id>")
@login_required
def detail(item_id):
    return render_template("detail.html", item_id=item_id)


@app.route("/history")
@login_required
def history():
    return render_template("history.html")


@app.route("/deleted")
@admin_required
def deleted():
    return render_template("deleted.html")


@app.route("/users")
@admin_required
def users():
    return render_template("users.html")


# ==========================================
# 認証 API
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
# 文房具・在庫 API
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
            jsonify(
                {
                    "message": f"商品を登録しました（{mgmt_code}）",
                    "next_code": next_code,
                }
            ),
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
        after_stock = db.updateStock(item_id, session["user_id"], operation, quantity)
        return jsonify({"message": f"{operation}が完了しました", "stock": after_stock})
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
# 履歴 API
# ==========================================
@app.route("/api/history", methods=["GET"])
@login_required
def api_unified_history():
    items = db.getAllUnifiedHistory(
        user_id=session["user_id"],
        is_admin=session.get("is_administrator", False),
    )
    return jsonify(items)


@app.route("/api/history/stock", methods=["GET"])
@login_required
def api_stock_history():
    target_user_id = None if session.get("is_administrator") else session["user_id"]
    return jsonify(db.getHistory(target_user_id))


@app.route("/api/history/operation", methods=["GET"])
@admin_required
def api_operation_history():
    return jsonify(db.getOperationHistory())


# ==========================================
# ユーザー管理 API
# ==========================================
@app.route("/api/users", methods=["GET"])
@admin_required
def api_get_users():
    return jsonify(db.getUsers())


@app.route("/api/users", methods=["POST"])
@admin_required
def api_create_user():
    data = request.get_json() or {}
    name = data.get("name", "").strip()
    email = data.get("email", "").strip()
    password = data.get("password", "")
    is_admin = 1 if data.get("is_administrator") else 0

    if not name or not email or not password:
        return jsonify({"message": "必須項目を入力してください"}), 400
    if not re.match(r"^[a-zA-Z0-9]{8,}$", password):
        return (
            jsonify({"message": "パスワードは半角英数字8文字以上で入力してください"}),
            400,
        )

    try:
        db.setUser((name, email, generate_password_hash(password), is_admin))
        return jsonify({"message": "ユーザーを追加しました"}), 201
    except Exception as e:
        if "Duplicate entry" in str(e):
            return (
                jsonify({"message": "このメールアドレスは既に登録されています"}),
                409,
            )
        return jsonify({"message": "ユーザー登録に失敗しました"}), 500


@app.route("/api/users/<int:user_id>", methods=["PUT"])
@admin_required
def api_update_user(user_id):
    data = request.get_json() or {}
    try:
        db.updateUser(
            user_id,
            data["name"].strip(),
            data["email"].strip(),
            1 if data.get("is_administrator") else 0,
        )
        return jsonify({"message": "ユーザー情報を更新しました"})
    except Exception as e:
        if "Duplicate entry" in str(e):
            return (
                jsonify({"message": "このメールアドレスは既に登録されています"}),
                409,
            )
        return jsonify({"message": "更新に失敗しました"}), 400


@app.route("/api/users/<int:user_id>/status", methods=["PUT"])
@admin_required
def api_toggle_user_status(user_id):
    data = request.get_json() or {}
    try:
        db.updateUserStatus(user_id, 1 if data.get("is_active") else 0)
        return jsonify({"message": "状態を変更しました"})
    except ValueError as e:
        return jsonify({"message": str(e)}), 400


@app.route("/api/users/<int:user_id>/password", methods=["PUT"])
@admin_required
def api_reset_user_password(user_id):
    data = request.get_json() or {}
    password = data.get("password", "")
    if not re.match(r"^[a-zA-Z0-9]{8,}$", password):
        return (
            jsonify({"message": "パスワードは半角英数字8文字以上で入力してください"}),
            400,
        )
    db.updateUserPassword(user_id, generate_password_hash(password))
    return jsonify({"message": "パスワードを再設定しました"})


if __name__ == "__main__":
    app.run(debug=True)
