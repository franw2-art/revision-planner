# GCSE Mock Revision Planner

A simple revision planner that runs in the browser (Safari or Chrome) and is hosted free on GitHub Pages.

## Files
- `index.html` – the page
- `styles.css` – colours and layout
- `app.js` – how the planner works. **Section 1 at the top holds the starting plan** (dates, hours, subjects, priorities and tasks).

## Where the data is saved
Changes are saved automatically in the browser on the device being used. They are **not** saved to GitHub.
- Use **Export backup** regularly. It downloads a `.json` file.
- Use **Import backup** to restore it, or to move the plan to another device or browser.

## Updating the app
1. In this repository, open the file you want to change and select the pencil (Edit) icon, or upload a replacement file with **Add file → Upload files**.
2. Select **Commit changes**.
3. Wait a minute or two, then refresh the planner.

Updating the files does not erase saved progress. If you change the starting plan in `app.js`, export a backup first, then select **Reset** in the planner to load the new starting plan.
