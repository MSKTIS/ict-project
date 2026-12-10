from mysql.connector import pooling

# コネクションプール (database名を stationery_db に変更)
pool = pooling.MySQLConnectionPool(
    pool_name="ict_pool",
    pool_size=10,
    host="DBサーバーのプライベートIP",
    port=3306,
    user="ict_user",
    password="パスワード",
    database="stationery_db",
    charset="utf8mb4",
)


# ==========================================
# 1. 文房具テーブル (stationery)
# ==========================================
def getStationery():
    """有効な在庫一覧取得 (SC-02)"""
    with pool.get_connection() as conn, conn.cursor(dictionary=True) as cursor:
        sql = """
            SELECT id, management_code, maker_name, name, product_code,
                   price, stock, warning_stock, category
            FROM stationery
            WHERE deleted_at IS NULL
            ORDER BY management_code ASC;
        """
        cursor.execute(sql)
        return cursor.fetchall()


def getStationeryById(item_id):
    """商品詳細1件取得 (SC-04)"""
    with pool.get_connection() as conn, conn.cursor(dictionary=True) as cursor:
        cursor.execute("SELECT * FROM stationery WHERE id = %s;", (item_id,))
        return cursor.fetchone()


def getNextManagementCode():
    """次の管理番号を提案 (SC-03: ST-0101から連番)"""
    with pool.get_connection() as conn, conn.cursor(dictionary=True) as cursor:
        cursor.execute("SELECT MAX(id) AS max_id FROM stationery;")
        row = cursor.fetchone()
        next_num = (row["max_id"] or 100) + 1
        return f"ST-{next_num:04d}"


def setStationery(val, user_id):
    """商品新規登録 + 操作履歴記録 (SC-03)"""
    # val: (management_code, maker_name, name, product_code, price, stock, warning_stock, category)
    with pool.get_connection() as conn, conn.cursor(dictionary=True) as cursor:
        try:
            sql = """
                INSERT INTO stationery
                (management_code, maker_name, name, product_code, price, stock, warning_stock, category)
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s);
            """
            cursor.execute(sql, val)
            new_id = cursor.lastrowid

            detail = f"新規登録: {val[0]} {val[2]} (初期在庫: {val[5]})"
            _insert_history(
                cursor, new_id, user_id, "新規登録", val[5], 0, val[5], detail
            )
            conn.commit()
            return new_id
        except Exception:
            conn.rollback()
            raise


def updateStationery(item_id, val, user_id):
    """商品情報編集 + 操作履歴記録 (SC-04)"""
    # val: (management_code, maker_name, name, product_code, price, warning_stock, category)
    with pool.get_connection() as conn, conn.cursor(dictionary=True) as cursor:
        try:
            cursor.execute("SELECT * FROM stationery WHERE id = %s;", (item_id,))
            before = cursor.fetchone()

            sql = """
                UPDATE stationery
                SET management_code=%s, maker_name=%s, name=%s, product_code=%s,
                    price=%s, warning_stock=%s, category=%s
                WHERE id=%s AND deleted_at IS NULL;
            """
            cursor.execute(sql, (*val, item_id))

            detail = (
                f"管理番号: {before['management_code']} → {val[0]}\n"
                f"メーカー: {before['maker_name'] or 'なし'} → {val[1] or 'なし'}\n"
                f"商品名: {before['name']} → {val[2]}\n"
                f"製品番号: {before['product_code'] or 'なし'} → {val[3] or 'なし'}\n"
                f"単価: {before['price']}円 → {val[4]}円\n"
                f"警告数量: {before['warning_stock']} → {val[5]}"
            )
            _insert_history(
                cursor,
                item_id,
                user_id,
                "商品編集",
                0,
                before["stock"],
                before["stock"],
                detail,
            )
            conn.commit()
        except Exception:
            conn.rollback()
            raise


def updateStock(item_id, user_id, operation, quantity):
    """入出庫処理（在庫更新と履歴登録を同時実行）(SC-04)"""
    with pool.get_connection() as conn, conn.cursor(dictionary=True) as cursor:
        try:
            cursor.execute(
                "SELECT stock FROM stationery WHERE id = %s AND deleted_at IS NULL FOR"
                " UPDATE;",
                (item_id,),
            )
            item = cursor.fetchone()
            if not item:
                raise ValueError("対象の商品が存在しません")

            before_stock = item["stock"]
            if operation == "出庫":
                if before_stock < quantity:
                    raise ValueError("在庫数が不足しています")
                after_stock = before_stock - quantity
            elif operation == "入庫":
                after_stock = before_stock + quantity
            else:
                raise ValueError("不正な操作種別です")

            cursor.execute(
                "UPDATE stationery SET stock = %s WHERE id = %s;",
                (after_stock, item_id),
            )
            detail = f"{operation}: {quantity}個 ({before_stock} → {after_stock})"
            _insert_history(
                cursor,
                item_id,
                user_id,
                operation,
                quantity,
                before_stock,
                after_stock,
                detail,
            )
            conn.commit()
            return after_stock
        except Exception:
            conn.rollback()
            raise


def getDeletedStationery():
    """削除済み商品一覧（180日以内・完全削除済みを除く）取得"""
    with pool.get_connection() as conn, conn.cursor(dictionary=True) as cursor:
        sql = """
            SELECT id, management_code, name, maker_name, product_code,
                   category, stock,
                   DATE_FORMAT(deleted_at, '%Y/%m/%d %H:%i') AS deleted_at
            FROM stationery
            WHERE deleted_at IS NOT NULL
              AND deleted_at > '1970-01-02 00:00:00'
              AND deleted_at >= DATE_SUB(NOW(), INTERVAL 180 DAY)
            ORDER BY deleted_at DESC;
        """
        cursor.execute(sql)
        return cursor.fetchall()


def purgeStationery(item_id, user_id):
    """完全削除（復元一覧から永久非表示にし、管理番号再利用不可・履歴保持）"""
    with pool.get_connection() as conn, conn.cursor(dictionary=True) as cursor:
        try:
            cursor.execute(
                "SELECT management_code, name, stock FROM stationery WHERE id = %s;",
                (item_id,),
            )
            item = cursor.fetchone()
            if not item:
                raise ValueError("対象の商品が見つかりません")

            cursor.execute(
                "UPDATE stationery SET deleted_at = '1970-01-01 00:00:00' WHERE id"
                " = %s;",
                (item_id,),
            )
            detail = f"完全削除（管理番号再利用不可）: {item['management_code']} {item['name']}"
            _insert_history(
                cursor,
                item_id,
                user_id,
                "完全削除",
                0,
                item["stock"],
                item["stock"],
                detail,
            )
            conn.commit()
        except Exception:
            conn.rollback()
            raise


def restoreStationery(item_id, user_id):
    """削除済み商品の復元（重複チェック付き）(SC-07)"""
    with pool.get_connection() as conn, conn.cursor(dictionary=True) as cursor:
        try:
            cursor.execute("SELECT * FROM stationery WHERE id = %s;", (item_id,))
            target = cursor.fetchone()
            if not target:
                raise ValueError("対象の商品が見つかりません")

            cursor.execute(
                """
                SELECT id FROM stationery
                WHERE deleted_at IS NULL
                  AND (management_code = %s OR name = %s);
            """,
                (target["management_code"], target["name"]),
            )
            if cursor.fetchone():
                raise ValueError(
                    "復元できません。同じ商品が登録されていないか確認してください。"
                )

            cursor.execute(
                "UPDATE stationery SET deleted_at = NULL WHERE id = %s;", (item_id,)
            )
            detail = f"復元: {target['management_code']} {target['name']}"
            _insert_history(
                cursor,
                item_id,
                user_id,
                "復元",
                0,
                target["stock"],
                target["stock"],
                detail,
            )
            conn.commit()
        except Exception:
            conn.rollback()
            raise


# ==========================================
# 2. ユーザテーブル (user ※単数形に変更)
# ==========================================
def getUserByEmail(email):
    """ログイン認証用 (SC-01)"""
    with pool.get_connection() as conn, conn.cursor(dictionary=True) as cursor:
        cursor.execute("SELECT * FROM user WHERE email = %s;", (email,))
        return cursor.fetchone()


def getUsers():
    """ユーザー一覧取得 (SC-08)"""
    with pool.get_connection() as conn, conn.cursor(dictionary=True) as cursor:
        cursor.execute(
            "SELECT id, name, email, is_administrator, is_active FROM user ORDER BY"
            " id ASC;"
        )
        return cursor.fetchall()


def setUser(val):
    """ユーザー新規追加 (SC-08)"""
    # val: (name, email, hashed_password, is_administrator)
    with pool.get_connection() as conn, conn.cursor(dictionary=True) as cursor:
        sql = """
            INSERT INTO user
            (name, email, password, is_administrator, is_active)
            VALUES (%s, %s, %s, %s, 1);
        """
        cursor.execute(sql, val)
        conn.commit()


def updateUser(user_id, name, email, is_administrator):
    """ユーザー情報・権限編集 (SC-08)"""
    with pool.get_connection() as conn, conn.cursor(dictionary=True) as cursor:
        sql = "UPDATE user SET name=%s, email=%s, is_administrator=%s WHERE id=%s;"
        cursor.execute(sql, (name, email, is_administrator, user_id))
        conn.commit()


def updateUserStatus(user_id, is_active):
    """ユーザーの有効/無効切替（最後の有効な管理者は無効化不可）(SC-08)"""
    with pool.get_connection() as conn, conn.cursor(dictionary=True) as cursor:
        if not is_active:
            cursor.execute(
                "SELECT is_administrator FROM user WHERE id = %s;", (user_id,)
            )
            target = cursor.fetchone()
            if target and target["is_administrator"]:
                cursor.execute(
                    "SELECT COUNT(*) AS cnt FROM user WHERE is_administrator = 1 AND"
                    " is_active = 1;"
                )
                if cursor.fetchone()["cnt"] <= 1:
                    raise ValueError("最後の有効な管理者は無効化できません")

        cursor.execute(
            "UPDATE user SET is_active = %s WHERE id = %s;", (is_active, user_id)
        )
        conn.commit()


def updateUserPassword(user_id, hashed_password):
    """パスワード再設定 (SC-08)"""
    with pool.get_connection() as conn, conn.cursor(dictionary=True) as cursor:
        cursor.execute(
            "UPDATE user SET password = %s WHERE id = %s;",
            (hashed_password, user_id),
        )
        conn.commit()


# ==========================================
# 3. 履歴テーブル (history)
# ==========================================
def _insert_history(
    cursor,
    item_id,
    user_id,
    operation,
    quantity,
    before_stock,
    after_stock,
    detail_text=None,
):
    """内部用：履歴登録ヘルパー"""
    sql = """
        INSERT INTO history
        (item_id, user_id, operation, quantity, before_stock, after_stock, detail_text, created_at)
        VALUES (%s, %s, %s, %s, %s, %s, %s, NOW());
    """
    cursor.execute(
        sql,
        (
            item_id,
            user_id,
            operation,
            quantity,
            before_stock,
            after_stock,
            detail_text,
        ),
    )


def getHistory(user_id=None):
    """入出庫履歴取得（一般ユーザーは自分の履歴のみ）(SC-05)"""
    with pool.get_connection() as conn, conn.cursor(dictionary=True) as cursor:
        sql = """
            SELECT h.id, h.created_at, s.management_code, s.name AS item_name,
                   h.operation, h.quantity, h.before_stock, h.after_stock, u.name AS user_name
            FROM history h
            JOIN stationery s ON h.item_id = s.id
            JOIN user u ON h.user_id = u.id
            WHERE h.operation IN ('入庫', '出庫')
        """
        params = []
        if user_id is not None:
            sql += " AND h.user_id = %s"
            params.append(user_id)
        sql += " ORDER BY h.created_at DESC;"

        cursor.execute(sql, params)
        return cursor.fetchall()


def getOperationHistory():
    """全操作履歴取得（管理者専用）(SC-06)"""
    with pool.get_connection() as conn, conn.cursor(dictionary=True) as cursor:
        sql = """
            SELECT h.id, h.created_at, u.name AS user_name,
                   s.management_code, s.name AS item_name, h.operation, h.detail_text
            FROM history h
            JOIN stationery s ON h.item_id = s.id
            JOIN user u ON h.user_id = u.id
            ORDER BY h.created_at DESC;
        """
        cursor.execute(sql)
        return cursor.fetchall()


def getAllUnifiedHistory(user_id=None, is_admin=False):
    """履歴画面用：管理者は全履歴、一般ユーザーは自分の入出庫履歴のみ取得"""
    with pool.get_connection() as conn, conn.cursor(dictionary=True) as cursor:
        sql = """
            SELECT h.id,
                   DATE_FORMAT(h.created_at, '%Y/%m/%d %H:%i') AS datetime,
                   s.management_code AS control_number,
                   s.product_code,
                   s.maker_name AS maker,
                   s.category,
                   s.name,
                   h.operation AS action,
                   h.quantity,
                   h.before_stock AS before_val,
                   h.after_stock AS after_val,
                   u.name AS actor,
                   h.detail_text AS detail
            FROM history h
            JOIN stationery s ON h.item_id = s.id
            JOIN user u ON h.user_id = u.id
        """
        params = []
        if not is_admin:
            sql += " WHERE h.user_id = %s AND h.operation IN ('入庫', '出庫')"
            params.append(user_id)
        sql += " ORDER BY h.created_at DESC;"

        cursor.execute(sql, params)
        return cursor.fetchall()
