@echo off
cd /d "C:\Users\Administrator\Downloads\autometa-20260527-b\autometa-20260506"
echo Adding files...
git add -A
echo Committing...
git commit -m "update project"
echo Pushing to GitHub...
git push -u origin master
echo Done!
pause
