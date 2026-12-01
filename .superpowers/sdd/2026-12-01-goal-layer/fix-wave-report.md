# Fix wave report
1. store.js: milestone bonus paid once per goal per night (goal.milestoneBonusNight); later milestones tick unpaid. Test added.
2. GoalsTab: "+ New goal" never disabled; hint "3 active, new goals start paused." at cap.
3. saveFile.js: goals validated after migration (id/title/kind/status), collections defaulted, "N damaged goal(s) skipped" warning. Tests added; existing "not re-migrated" test fixture given kind/status.
4. GoalWizard: kind toggle disabled when editing a goal with milestones, with hint.
5. ArkhamWing: if-then panel only for active/paused goals.
6. App.jsx: order GoalsStrip, CaseFile, BatSignal, BatPanel, DispatchGrid.
Tests: npm test -> 75 passed. npm run build -> passes.
