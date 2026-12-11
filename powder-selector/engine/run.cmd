@echo off
rem 粉体设备选型引擎
rem 用法（在 PowerShell 里推荐直接调 models.exe）：
rem   models.exe select --material 氯化钠 --d50 7 --cap 3.5
rem   models.exe find --d97 10 --cap 500
rem   models.exe get MQW06
setlocal
"%~dp0models.exe" %*
