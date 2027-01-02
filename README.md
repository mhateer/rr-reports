# RR by Mahateer

A private site for RR records. Everyone sees the same "Enter PIN" page.

| Who | What they enter | What opens |
|---|---|---|
| Viewer (for example the SDM) | `APP_PIN` | The report. Nothing can be changed. |
| Admin | `ADMIN_PIN_1`, then `ADMIN_PIN_2` within 2 minutes | Add, edit, delete, paste from a sheet, download a backup, view the report |

After the first admin PIN the page says "Not opened. Enter your PIN again", exactly as it does for a wrong PIN. That is on purpose, so nobody watching learns there is an admin login. If the second PIN is wrong, start again from the first.

## Put it online with Vercel

1. Put this folder in a **private** GitHub repository.
2. In Vercel, choose Add New > Project and import the repository.
3. Open the project's **Storage** tab, create a **Neon Postgres** database and connect it to the project. This adds `DATABASE_URL`. Any other Postgres works too: set `DATABASE_URL` yourself.
4. In Settings > Environment Variables add:
   - `APP_PIN`, `ADMIN_PIN_1`, `ADMIN_PIN_2`: three different PINs, 6 digits or more
   - `SESSION_SECRET`: 32 or more random characters
   - `WHATSAPP_NUMBER`: 923041276970
5. Redeploy. The tables are created the first time someone signs in.
6. Sign in as admin, press **Paste from a sheet** and paste columns A to H from your Google Sheet.

## Run on your computer (Node 20.9 or newer)

Copy `.env.example` to `.env.local`, fill it in, then:

    npm install
    npm run dev

## Good to know

- RR Number is unique. Pasting a row whose RR Number is already saved updates that record. Blank cells keep the saved value; to clear a value, edit the record.
- A record with no submitted date and no locator date is in **Pending Records**. A record with a locator date and no submitted date is in **Pending Locator**, a separate list that sits after Pending and before Submitted. Once a submitted date is entered, its stage is the latest step that has a date.
- Existing databases add the locator date column automatically. Old records keep their current stage.
- After 10 wrong PINs from one internet address, that address waits 15 minutes.
- Viewer sessions last 12 hours, admin sessions 4 hours. Changing any PIN and redeploying signs everyone out.
- Press **Download backup** regularly. The file opens in Excel, and its rows can be pasted back in.
# rr-reports
