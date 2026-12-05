import os
import time
import subprocess
import requests
from datetime import datetime, date
from winotify import Notification, audio

BASE_URL = "http://localhost:8080/api"
AUTH_URL = f"{BASE_URL}/auth/login"
CHECK_INTERVAL = 5
GENERATE_INTERVAL = 60
APP_ID = "Smart Medicine Reminder"

session = requests.Session()
active_reminder_id = None
last_generation_time = 0
user_id = None
access_token = None


def login():
    """Log in using credentials stored in Windows environment variables."""
    global user_id, access_token
    email = os.environ.get("MEDICINE_EMAIL")
    password = os.environ.get("MEDICINE_PASSWORD")
    if not email or not password:
        print("LOGIN REQUIRED: MEDICINE_EMAIL or MEDICINE_PASSWORD is missing.")
        print("Set both variables in PowerShell, then restart this service.")
        return False
    try:
        response = session.post(
            AUTH_URL, json={"email": email, "password": password}, timeout=15
        )
        response.raise_for_status()
        result = response.json()
        token = result.get("token")
        returned_user_id = result.get("userId")
        if not token or returned_user_id is None:
            print("LOGIN ERROR: Response did not include token and userId.")
            print("Check that AuthService/AuthController return both fields.")
            return False
        access_token = token
        user_id = returned_user_id
        session.headers.update({"Authorization": f"Bearer {access_token}"})
        print(f"LOGIN SUCCESSFUL. Reminder service connected for user ID {user_id}.")
        return True
    except requests.RequestException as error:
        print("LOGIN ERROR:", error)
        if getattr(error, "response", None) is not None:
            print("Backend response:", error.response.text[:500])
        return False
    except (ValueError, TypeError) as error:
        print("LOGIN RESPONSE ERROR:", error)
        return False


def authenticated_request(method, url, **kwargs):
    if not access_token and not login():
        return None
    response = session.request(method, url, timeout=15, **kwargs)
    if response.status_code in (401, 403):
        print(f"HTTP {response.status_code}: retrying after login...")
        if login():
            response = session.request(method, url, timeout=15, **kwargs)
    return response


def reminder_urls():
    if user_id is None:
        return None, None
    return f"{BASE_URL}/reminders/{user_id}", f"{BASE_URL}/reminders/generate-today"


def dismiss_windows_alarm():
    script = r"""
    $null = [Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime]
    [Windows.UI.Notifications.ToastNotificationManager]::History.Clear('Smart Medicine Reminder')
    """
    try:
        result = subprocess.run(
            ["powershell.exe", "-NoProfile", "-NonInteractive", "-Command", script],
            capture_output=True, text=True, timeout=10,
            creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
        )
        if result.returncode != 0:
            print("Windows could not dismiss the alarm:", result.stderr.strip())
            return False
        return True
    except (subprocess.SubprocessError, OSError) as error:
        print("Windows alarm dismissal error:", error)
        return False


def stop_alarm():
    global active_reminder_id
    if active_reminder_id is not None:
        reminder_id = active_reminder_id
        if dismiss_windows_alarm():
            print(f"WINDOWS ALARM DISMISSED: reminder {reminder_id}")
        else:
            print("Could not confirm that Windows dismissed the alarm.")
        active_reminder_id = None


def show_reminder(reminder):
    global active_reminder_id
    name = reminder.get("medicineName", "Medicine")
    dosage = reminder.get("dosage") or ""
    notification = Notification(
        app_id=APP_ID, title="Medicine Reminder",
        msg=f"Time to take {name} {dosage}".strip(), duration="long",
    )
    notification.set_audio(audio.LoopingAlarm, loop=True)
    notification.show()
    active_reminder_id = reminder.get("id")
    print(f"WINDOWS LOOPING ALARM STARTED: {name} - {dosage}")


def generate_today_reminders():
    global last_generation_time
    _, url = reminder_urls()
    if not url:
        return
    try:
        response = authenticated_request("POST", url)
        if response is None:
            return
        response.raise_for_status()
        result = response.json()
        print("Daily reminders checked. New records:", result.get("createdCount", 0))
        last_generation_time = time.time()
    except requests.RequestException as error:
        print("Reminder generation error:", error)
        if getattr(error, "response", None) is not None:
            print("Backend response:", error.response.text[:500])


def parse_snooze(value):
    if not value:
        return None
    try:
        return datetime.fromisoformat(value.replace("Z", "+00:00")).replace(tzinfo=None)
    except (TypeError, ValueError):
        return None


def is_due_and_not_snoozed(reminder, now):
    reminder_date = reminder.get("reminderDate")
    reminder_time = reminder.get("reminderTime")
    if not reminder_date or not reminder_time:
        return False
    try:
        time_text = reminder_time
        if len(time_text) == 5:
            time_text += ":00"
        scheduled = datetime.combine(
            date.fromisoformat(reminder_date),
            datetime.strptime(time_text, "%H:%M:%S").time(),
        )
    except ValueError:
        print("Invalid reminder date/time:", reminder_date, reminder_time)
        return False
    if scheduled > now:
        return False
    snoozed_until = parse_snooze(reminder.get("snoozedUntil"))
    return not snoozed_until or snoozed_until <= now


def check_reminders():
    global active_reminder_id
    url, _ = reminder_urls()
    if not url:
        return
    try:
        response = authenticated_request("GET", url)
        if response is None:
            return
        response.raise_for_status()
        reminders = response.json()
        now = datetime.now()
        pending_due = [
            item for item in reminders
            if item.get("status") == "PENDING" and is_due_and_not_snoozed(item, now)
        ]
        current = next(
            (item for item in reminders if item.get("id") == active_reminder_id), None
        )
        if active_reminder_id is not None:
            still_due = (
                current is not None and current.get("status") == "PENDING"
                and is_due_and_not_snoozed(current, now)
            )
            if not still_due:
                stop_alarm()
        if active_reminder_id is None and pending_due:
            show_reminder(pending_due[0])
    except requests.RequestException as error:
        print("Backend connection error:", error)
        if getattr(error, "response", None) is not None:
            print("Backend response:", error.response.text[:500])
    except Exception as error:
        print("Reminder checking error:", error)


def main():
    global last_generation_time
    print("==========================================")
    print(" SMART MEDICINE REMINDER - PYTHON")
    print(" Windows background service started")
    print(" JWT login enabled; user ID comes from login")
    print(" Original Windows LoopingAlarm preserved")
    print("==========================================")
    if not login():
        print("Service stopped. Set credentials and restart this script.")
        return
    while True:
        if time.time() - last_generation_time >= GENERATE_INTERVAL:
            generate_today_reminders()
        check_reminders()
        time.sleep(CHECK_INTERVAL)


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        stop_alarm()
        print("Windows reminder service stopped.")
