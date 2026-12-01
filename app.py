import os
from flask import Flask, render_template, request, jsonify
from dotenv import load_dotenv
from supabase import create_client, Client

load_dotenv()

app = Flask(__name__)

SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_KEY = os.getenv("SUPABASE_KEY")

supabase: Client | None = None
if SUPABASE_URL and SUPABASE_KEY:
    supabase = create_client(SUPABASE_URL, SUPABASE_KEY)


def database():
    """Return the configured Supabase client or raise a clear setup error."""
    if supabase is None:
        raise RuntimeError(
            "Supabase is not configured. Set SUPABASE_URL and SUPABASE_KEY in .env."
        )
    return supabase


def clean_student(data):
    """Validate and normalize student form data."""
    student_id = str(data.get("student_id", "")).strip()
    name = str(data.get("name", "")).strip()
    program = str(data.get("program", "")).strip()
    section = str(data.get("section", "")).strip()
    year_value = data.get("year", "")

    if not all([student_id, name, program, section, str(year_value).strip()]):
        raise ValueError("Please complete all student fields.")

    try:
        year = int(year_value)
    except (TypeError, ValueError):
        raise ValueError("Year must be a number.")

    if year < 1 or year > 6:
        raise ValueError("Year must be between 1 and 6.")

    return {
        "student_id": student_id,
        "name": name,
        "program": program,
        "year": year,
        "section": section,
    }


@app.route("/")
def home():
    return render_template("index.html")


@app.get("/api/health")
def health():
    return jsonify({"status": "ok", "database_configured": supabase is not None})


@app.get("/api/students")
def get_students():
    try:
        response = database().table("students").select("*").order("id", desc=True).execute()
        return jsonify(response.data or [])
    except Exception as error:
        return jsonify({"error": str(error)}), 500


@app.get("/api/students/<int:student_record_id>")
def get_student(student_record_id):
    try:
        response = (
            database().table("students")
            .select("*")
            .eq("id", student_record_id)
            .limit(1)
            .execute()
        )
        if not response.data:
            return jsonify({"error": "Student record not found."}), 404
        return jsonify(response.data[0])
    except Exception as error:
        return jsonify({"error": str(error)}), 500


@app.post("/api/students")
def create_student():
    try:
        student = clean_student(request.get_json(silent=True) or {})
        response = database().table("students").insert(student).execute()
        if not response.data:
            return jsonify({"error": "Student was not created."}), 500
        return jsonify({"message": "Student added successfully.", "student": response.data[0]}), 201
    except ValueError as error:
        return jsonify({"error": str(error)}), 400
    except Exception as error:
        message = str(error)
        if "student_id" in message.lower() or "duplicate" in message.lower() or "unique" in message.lower():
            return jsonify({"error": "That Student ID already exists. Please use a different ID."}), 409
        return jsonify({"error": message}), 500


@app.put("/api/students/<int:student_record_id>")
def update_student(student_record_id):
    try:
        student = clean_student(request.get_json(silent=True) or {})
        response = (
            database().table("students")
            .update(student)
            .eq("id", student_record_id)
            .execute()
        )
        if not response.data:
            return jsonify({"error": "Student record not found or no changes were saved."}), 404
        return jsonify({"message": "Student updated successfully.", "student": response.data[0]})
    except ValueError as error:
        return jsonify({"error": str(error)}), 400
    except Exception as error:
        message = str(error)
        if "duplicate" in message.lower() or "unique" in message.lower():
            return jsonify({"error": "That Student ID already exists. Please use a different ID."}), 409
        return jsonify({"error": message}), 500


@app.delete("/api/students/<int:student_record_id>")
def delete_student(student_record_id):
    try:
        response = (
            database().table("students")
            .delete()
            .eq("id", student_record_id)
            .execute()
        )
        if not response.data:
            return jsonify({"error": "Student record not found."}), 404
        return jsonify({"message": "Student deleted successfully."})
    except Exception as error:
        return jsonify({"error": str(error)}), 500


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=int(os.getenv("PORT", 5000)), debug=True)
