@echo off
title Lin Arena - LAN
echo Starting Lin Arena on all IPv4 interfaces. Use only on a trusted network.
"%~dp0LinArena.exe" --lan
if errorlevel 1 pause
