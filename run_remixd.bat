@echo off
echo ===================================================
echo     Demarrage de SafeClub Remix Bridge
echo ===================================================
echo.
echo Connexion en cours...
echo Une fois connecte, allez sur Remix > Workspaces > connect to localhost
echo.
echo NE FERMEZ PAS CETTE FENETRE TANT QUE VOUS TRAVAILLEZ SUR REMIX
echo.

node node_modules\@remix-project\remixd\src\bin\remixd.js -s .

echo.
echo Le programme s'est arrete.
pause
