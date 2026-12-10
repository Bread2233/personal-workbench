@echo off
rem Centralize all network downloads under _downloads/
set ELECTRON_MIRROR=https://npmmirror.com/mirrors/electron/
set electron_config_cache=%CD%\_downloads\electron-cache
set npm_config_electron_config_cache=%CD%\_downloads\electron-cache
set ELECTRON_BUILDER_CACHE=%CD%\_downloads\builder-cache
echo [setup] npm-cache:   %CD%\_downloads\npm-cache
echo [setup] electron:    %electron_config_cache%
echo [setup] builder:     %ELECTRON_BUILDER_CACHE%
if "%1"=="download" (
  echo [setup] downloading electron binary...
  node node_modules\electron\install.js
)
