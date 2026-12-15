# Panara product requirements

Panara helps archers record an archery session on a phone at the range, review the score and shot placement, and revisit or share the result. The interface uses Indonesian. See the [design guide](DESIGN.md) for mobile behavior and the [page map](ARCHITECTURE.md#page-map) for implementation entry points.

## Start a session

On **Latihan**, choose a target, session mode, and input method. Enter a whole-number distance from 1 to 150 meters. The session name is optional. Panara remembers setup preferences and starts each new session with an empty name field.

| Mode | Session rules |
| --- | --- |
| **Scoring** | Set 1–20 ends and 1–12 arrows per end. The result shows pass status based on the session's percentage or fixed-point threshold. A fixed-point threshold above the maximum possible score blocks the start. |
| **Latihan** | Start with one end and five arrow slots. The archer can add or remove slots and add ends as they go. The result uses the number of arrows actually recorded and has no pass status. An empty final end can be omitted if it has no notes and there is an earlier end. |

Built-in and saved target presets are available at setup. **Pengaturan** lets users edit target geometry, ring colors and scores, the default scoring threshold, and arrow display preferences. The target and applicable threshold are captured when a session starts. Later changes to those defaults apply to new sessions.

In **Pengaturan → Target**, choose a **Preset tersimpan** and use **Hapus preset** to remove it from the target picker. Deletion requires confirmation and applies to user-saved presets. The active practice target, saved drafts, and history keep their own target configurations.

## Record and finish

- **Papan Target** records a hit or a miss from a tap or a hold-and-release gesture. The aiming magnifier helps with precise placement. A shot inside the board's box but outside the scoring rings records a **Miss** worth zero. Leaving the box during an aim cancels the gesture.
- **Skor Cepat** records an arrow by ring or as a miss. Its board shows labeled illustrative positions.
- In **Panahmu**, users can select a slot, remove a recorded placement, or reset the current end. An empty slot is still waiting for a score. Complete the relevant ends before advancing or finishing. Notes can be attached to an end.
- Reloading offers a choice to resume a saved draft or start over. A save failure leaves the draft available for retry. Finishing saves the session and opens its result, including total score, maximum score, percentage, and pass status when applicable.

## Review and share

**Riwayat** lists saved sessions and opens an individual result with end-by-end details. Users can edit session and end notes or delete a saved session. For **Scoring**, **Kelola hasil** supports a reasoned threshold correction and, for a result below the effective threshold, a coach pass that can be revoked. The original scoring record and the sequence of result decisions are preserved.

**Bagikan Hasil** exports a 1080 × 1920 Story PNG, with an optional background photo selected on the device. Users can open the editor from the saved result or its history detail.

## Data availability

Session data belongs to the browser profile and site origin. Panara has no account, cloud sync, or backup. Clearing site data removes local sessions. The browser shares one active draft slot across same-origin tabs.

Open the production app online to prepare offline access. After preparation, **Latihan**, **Riwayat**, and **Bagikan Hasil** can use cached pages and local session data.

## Terms used in the app

| Term | Meaning |
| --- | --- |
| **Latihan** | The home screen label and the session mode with flexible arrow and end counts. |
| **Rambahan** | An end, or group of arrows recorded together. |
| **Miss** | A recorded shot worth zero points. |
| **Batas lulus** | The percentage or fixed-point pass threshold for a Scoring session. |
| **Lulus oleh pelatih** | A coach pass recorded for a Scoring result below its effective threshold. |
