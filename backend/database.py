import mysql.connector
from mysql.connector import pooling

# コネクションプール
pool = pooling.MySQLConnectionPool(
    pool_name="ict_pool",
    pool_size=10,
    host="DBサーバーのプライベートIP",
    port=3306,
    user="ict_user",
    password="パスワード",
    database="ict_project",
    charset="utf8mb4",
)


# ---- 文房具テーブル ----
def getStationery():
    # コネクション確保、カーソル作成を行う
    # with文で自動的に解放
    with pool.get_connection() as conn, conn.cursor(dictionary=True) as cursor:
        cursor.execute("SELECT * FROM stationery;")
        return cursor.fetchall()


def setStationery(val):
    with pool.get_connection() as conn, conn.cursor(dictionary=True) as cursor:
        sql = """
            INSERT INTO stationery
            (maker_name, name, product_code, price, stock, category)
            VALUES (%s, %s, %s, %s, %s, %s)
        """
        cursor.execute(sql, val)
        conn.commit()


def deleteStationery(item_id):
    with pool.get_connection() as conn, conn.cursor(dictionary=True) as cursor:
        sql = """
            UPDATE stationery
            SET deleted_at = NOW()
            WHERE id = %s
        """
        cursor.execute(sql, (item_id,))
        conn.commit()


# ---- ユーザーテーブル ----
def getUsers():
    with pool.get_connection() as conn, conn.cursor(dictionary=True) as cursor:
        cursor.execute("SELECT * FROM users;")
        return cursor.fetchall()


def setUser(val):
    with pool.get_connection() as conn, conn.cursor(dictionary=True) as cursor:
        sql = """
            INSERT INTO users
            (name, email, password, is_administrator)
            VALUES (%s, %s, %s, %s)
        """
        cursor.execute(sql, val)
        conn.commit()


def deleteUser(user_id):
    with pool.get_connection() as conn, conn.cursor(dictionary=True) as cursor:
        sql = "DELETE FROM users WHERE id = %s"
        cursor.execute(sql, (user_id,))
        conn.commit()


# ---- 履歴テーブル ----
def getHistory():
    with pool.get_connection() as conn, conn.cursor(dictionary=True) as cursor:
        cursor.execute("SELECT * FROM history;")
        return cursor.fetchall()


def setHistory(val):
    with pool.get_connection() as conn, conn.cursor(dictionary=True) as cursor:
        sql = """
            INSERT INTO history
            (item_id, user_id, operation, quantity, created_at)
            VALUES (%s, %s, %s, %s, NOW())
        """

        cursor.execute(sql, val)
        conn.commit()


def deleteHistory(his_id):
    with pool.get_connection() as conn, conn.cursor(dictionary=True) as cursor:
        sql = "DELETE FROM history WHERE id = %s"

        cursor.execute(sql, (his_id,))
        conn.commit()
