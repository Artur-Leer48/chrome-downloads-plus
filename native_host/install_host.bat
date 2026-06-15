@echo off
setlocal enabledelayedexpansion

echo ============================================
echo  Downloads Plus - Native Host Setup
echo ============================================
echo.

:: --- Locate Python -----------------------------------------------------------
set "PYTHON_EXE="

python --version >nul 2>&1
if not errorlevel 1 (
    set "PYTHON_EXE=python"
    goto :python_found
)

for %%V in (314 313 312 311 310 39 38) do (
    if exist "%LOCALAPPDATA%\Programs\Python\Python%%V\python.exe" (
        set "PYTHON_EXE=%LOCALAPPDATA%\Programs\Python\Python%%V\python.exe"
        goto :python_found
    )
)

if exist "%LOCALAPPDATA%\Python\bin\python.exe" (
    set "PYTHON_EXE=%LOCALAPPDATA%\Python\bin\python.exe"
    goto :python_found
)

if exist "%USERPROFILE%\scoop\shims\python.exe" (
    set "PYTHON_EXE=%USERPROFILE%\scoop\shims\python.exe"
    goto :python_found
)

for %%V in (314 313 312 311 310 39 38) do (
    if exist "C:\Python%%V\python.exe" (
        set "PYTHON_EXE=C:\Python%%V\python.exe"
        goto :python_found
    )
)

echo [ERROR] Python not found.
echo Download Python at https://www.python.org/downloads/
echo Make sure "Add Python to PATH" is checked during installation.
pause
exit /b 1

:python_found
echo [OK] Python: !PYTHON_EXE!
"!PYTHON_EXE!" --version
echo.

:: --- Check tkinter -----------------------------------------------------------
"!PYTHON_EXE!" -c "import tkinter" >nul 2>&1
if errorlevel 1 (
    echo [ERROR] tkinter not available. Reinstall Python with default options.
    pause
    exit /b 1
)
echo [OK] tkinter available.
echo.

:: --- Get Extension ID --------------------------------------------------------
echo Open chrome://extensions, enable Developer mode, load the extension,
echo then copy the Extension ID shown below the extension name (32 characters).
echo.
set /p EXT_ID="Paste Extension ID: "

if "!EXT_ID!"=="" (
    echo [ERROR] No ID entered.
    pause
    exit /b 1
)

:: --- Build paths -------------------------------------------------------------
set "HOST_DIR=%~dp0"
if "!HOST_DIR:~-1!"=="\" set "HOST_DIR=!HOST_DIR:~0,-1!"

set "BAT_PATH=!HOST_DIR!\run_host.bat"
set "JSON_OUT=!HOST_DIR!\folder_picker_host_installed.json"

:: Write run_host.bat with the located Python path
(
    echo @echo off
    echo "!PYTHON_EXE!" "%%~dp0folder_picker_host.py"
) > "!BAT_PATH!"

echo [OK] run_host.bat updated.

:: --- Write host manifest -----------------------------------------------------
set "BAT_PATH_ESC=!BAT_PATH:\=\\!"

(
    echo {
    echo   "name": "com.downloads_plus.folder_picker",
    echo   "description": "Downloads Plus native messaging host",
    echo   "path": "!BAT_PATH_ESC!",
    echo   "type": "stdio",
    echo   "allowed_origins": [
    echo     "chrome-extension://!EXT_ID!/"
    echo   ]
    echo }
) > "!JSON_OUT!"

echo [OK] Host manifest written.

:: --- Register in Windows registry -------------------------------------------
set "REG_KEY=HKCU\Software\Google\Chrome\NativeMessagingHosts\com.downloads_plus.folder_picker"
reg add "!REG_KEY!" /ve /t REG_SZ /d "!JSON_OUT!" /f >nul

if errorlevel 1 (
    echo [ERROR] Could not write registry key.
    pause
    exit /b 1
)

echo [OK] Registry key set.
echo.
echo ============================================
echo  Setup complete!
echo ============================================
echo.
echo Next steps:
echo  1. Go to chrome://extensions
echo  2. Click the reload button on Downloads Plus
echo  3. Open the popup and click "Select folder..." to test
echo.
pause
