
    var form = document.getElementById('form');
    var input = document.getElementById('q');
    var sug = document.getElementById('sug');
    var heroLogo = document.getElementById('hero-logo');
    var searchGo = document.getElementById('searchGo');

    var BING_TAG_LOGO = 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjQ0IiBoZWlnaHQ9IjM1OCIgdmlld0JveD0iMCAwIDI0NCAzNTgiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxwYXRoIGQ9Ik0yNDMuMzggMjI5LjI5OUMyNDMuMzggMjMyLjg0NCAyNDMuMTg3IDIzNi4zNjggMjQyLjgwMiAyMzkuODQxQzI0MC41MSAyNjEuMDI1IDIzMS4zNDIgMjgwLjE4MSAyMTcuNTQxIDI5NC45OTdDMjE5LjI4IDI5My4wNjUgMjIwLjg0NyAyOTAuOTkxIDIyMi4yMjEgMjg4Ljc3QzIyMy4yOCAyODcuMDgyIDIyNC4yMjQgMjg1LjMyMyAyMjUuMDIgMjgzLjQ4N0MyMjUuMzA5IDI4Mi44ODQgMjI1LjU3MiAyODIuMjU1IDIyNS43OSAyODEuNjMxQzIyNi4wNTQgMjgxLjAyOCAyMjYuMjcyIDI4MC4zOTkgMjI2LjQ2NSAyNzkuNzc1QzIyNi42ODMgMjc5LjE5NyAyMjYuODc1IDI3OC41OTQgMjI3LjA0MyAyNzcuOTkxQzIyNy4yMSAyNzcuMzYyIDIyNy4zODIgMjc2LjczOCAyMjcuNTI0IDI3Ni4xMUMyMjcuNTUgMjc2LjAzOSAyMjcuNTc1IDI3NS45NjMgMjI3LjU5NSAyNzUuODkyQzIyNy43NDIgMjc1LjI2MyAyMjcuODU5IDI3NC42MzkgMjI3Ljk4MSAyNzQuMDFDMjI4LjEwMiAyNzMuMzYxIDIyOC4yMjQgMjcyLjcwNyAyMjguMzIgMjcyLjA1OEMyMjguMzIgMjcyLjAzMyAyMjguMzIgMjcyLjAzMyAyMjguMzIgMjcyLjAxM0MyMjguNDE3IDI3MS40MDkgMjI4LjQ4OCAyNzAuODA2IDIyOC41MzggMjcwLjE3N0MyMjguNjg2IDI2OC43NTIgMjI4Ljc1NyAyNjcuMzMzIDIyOC43NTcgMjY1Ljg4M0MyMjguNzU3IDI1Ny43MjkgMjI2LjUxIDI1MC4wNzggMjIyLjU4MSAyNDMuNTY4QzIyMS42ODggMjQyLjA0NiAyMjAuNyAyNDAuNjAxIDIxOS42MTUgMjM5LjIyN0MyMTguMzM3IDIzNy41ODQgMjE2Ljk2MyAyMzYuMDQzIDIxNS40NjcgMjM0LjYxOEMyMTEuNzUgMjMxLjAyMyAyMDcuNDEgMjI4LjA3NyAyMDIuNjA4IDIyNi4wMDRDMjAwLjUzNSAyMjUuMDg2IDE5OC4zNjQgMjI0LjM0MSAxOTYuMTQ0IDIyMy43ODNDMTk2LjExOCAyMjMuNzgzIDE5Ni4wNzMgMjIzLjc1NyAxOTYuMDQ3IDIyMy43NTdMMTk1LjI3NyAyMjMuNDk0TDE4NC4wMzUgMjE5LjYzNVYyMTkuNjFMMTU0LjYyNyAyMDkuNDk5QzE1NC41MzEgMjA5LjQ3NCAxNTQuNDA5IDIwOS40NzQgMTU0LjMzOCAyMDkuNDU0TDE1Mi41MDIgMjA4Ljc3OUMxNDYuNTkgMjA2LjQ2MiAxNDEuNjkyIDIwMi4xMjIgMTM4LjYzIDE5Ni41OTVMMTI3Ljg5NiAxNjkuMjFMMTE1LjU5IDEzNy44NDRMMTEzLjIyNyAxMzEuNzlMMTEyLjYyNCAxMzAuNTU4QzExMS45NDkgMTI4LjkxNSAxMTEuNTg0IDEyNy4xMyAxMTEuNTg0IDEyNS4yNzVDMTExLjU4NCAxMjQuNzkzIDExMS41ODQgMTI0LjMxMSAxMTEuNjM1IDEyMy44NzVDMTEyLjMzNSAxMTYuOTc0IDExOC4xOTYgMTExLjU2OSAxMjUuMjg5IDExMS41NjlDMTI3LjE3MSAxMTEuNTY5IDEyOC45ODEgMTExLjk1NSAxMzAuNjI0IDExMi42NTRMMTg1LjQyNSAxNDAuNzU1TDE5Ni4yMzUgMTQ2LjI4MUMyMDEuOTU0IDE0OS42ODQgMjA3LjI4MyAxNTMuNjg5IDIxMi4xNTYgMTU4LjIwMkMyMjkuODE2IDE3NC40MTcgMjQxLjM5NyAxOTcuMTQzIDI0My4xMzYgMjIyLjU1MUMyNDMuMjgzIDIyNC43OTIgMjQzLjM4IDIyNy4wMzMgMjQzLjM4IDIyOS4yOTlaIiBmaWxsPSJ1cmwoI3BhaW50MF9saW5lYXJfMTY0N18xNjA2KSIvPgo8cGF0aCBkPSJNMjI4LjczNiAyNjUuODc4QzIyOC43MzYgMjY4LjY3NyAyMjguNDczIDI3MS4zNzkgMjI3Ljk4NiAyNzQuMDExQzIyNy44MzkgMjc0LjcxMSAyMjcuNjk3IDI3NS40MSAyMjcuNTI5IDI3Ni4xMUMyMjcuMjE1IDI3Ny4zNjMgMjI2Ljg4IDI3OC41NjkgMjI2LjQ3IDI3OS43NzZDMjI2LjI1MiAyODAuNDA1IDIyNi4wMzQgMjgxLjAyOCAyMjUuNzk1IDI4MS42MzJDMjI1LjU1MiAyODIuMjYxIDIyNS4yODggMjgyLjg2NCAyMjUuMDI1IDI4My40ODhDMjI0LjIyOSAyODUuMzIzIDIyMy4yODUgMjg3LjA4MyAyMjIuMjI2IDI4OC43NzFDMjIwLjg1MiAyOTAuOTkyIDIxOS4yOCAyOTMuMDY2IDIxNy41NDYgMjk0Ljk5N0MyMDkuNTYgMzAzLjgzIDE4Mi40MzggMzE5LjU3OSAxNzIuNDQ0IDMyNS45NzhMMTUwLjI1NiAzMzkuNTM2QzEzNCAzNDkuNTU1IDExOC42MjcgMzU2LjY0NCA5OS4yNTI4IDM1Ny4xMjVDOTguMzM1MSAzNTcuMTUxIDk3LjQ0MjcgMzU3LjE3NiA5Ni41NTAzIDM1Ny4xNzZDOTUuMjk3OSAzNTcuMTc2IDk0LjA2NTggMzU3LjE1MSA5Mi44MzM2IDM1Ny4xMDVDNjAuMDIyOSAzNTUuODUzIDMxLjQwNTUgMzM4LjIzOCAxNC45MDYzIDMxMi4yMDZDNy4zNTY0NiAzMDAuMzExIDIuMzYyMSAyODYuNjU3IDAuNjczNjQ1IDI3MS45ODhDNC4yMTc4NyAyOTIuMDM2IDIxLjY5MDUgMzA3LjIzNyA0Mi43NTMxIDMwNy4yMzdDNTAuMTM1NiAzMDcuMjM3IDU3LjA2MTggMzA1LjM4MiA2My4xMTU5IDMwMi4wOTZDNjMuMTYxNSAzMDIuMDcxIDYzLjIxMjIgMzAyLjA0NSA2My4yNjI5IDMwMi4wMjVMNjUuNDMzMSAzMDAuNzIyTDc0LjI2NTggMjk1LjUxTDg1LjUwNjkgMjg4Ljg1MlYyODguNTM4TDg2Ljk1NyAyODcuNjcxTDE4Ny41NDQgMjI4LjA3OEwxOTUuMjg3IDIyMy40OTRMMTk2LjA1NyAyMjMuNzU4QzE5Ni4wODMgMjIzLjc1OCAxOTYuMTI4IDIyMy43ODMgMTk2LjE1NCAyMjMuNzgzQzE5OC4zNzQgMjI0LjMzNiAyMDAuNTQ1IDIyNS4wODYgMjAyLjYxOCAyMjYuMDA0QzIwNy40MiAyMjguMDc4IDIxMS43NiAyMzEuMDI0IDIxNS40NzcgMjM0LjYxOUMyMTYuOTczIDIzNi4wNDQgMjE4LjM0NyAyMzcuNTg1IDIxOS42MjUgMjM5LjIyOEMyMjAuNzEgMjQwLjYwMiAyMjEuNjk4IDI0Mi4wNTIgMjIyLjU5MSAyNDMuNTY4QzIyNi40OSAyNTAuMDczIDIyOC43MzYgMjU3LjcyNSAyMjguNzM2IDI2NS44NzhaIiBmaWxsPSJ1cmwoI3BhaW50MV9saW5lYXJfMTY0N18xNjA2KSIvPgo8cGF0aCBkPSJNODUuNTMyOSA2Ny4wMDA2TDg1LjQ5NzUgMjg4Ljg0Mkw3NC4yNTYzIDI5NS41MDRMNjUuNDE4NiAzMDAuNzEyTDYzLjI0MzQgMzAyLjAzQzYzLjIwNzkgMzAyLjAzIDYzLjE0MiAzMDIuMDY1IDYzLjExMTUgMzAyLjA5NkM1Ny4wNDczIDMwNS4zNjEgNTAuMTIxMSAzMDcuMjQyIDQyLjczMzUgMzA3LjI0MkMyMS42NjU5IDMwNy4yNDIgNC4yMjM2NiAyOTIuMDQxIDAuNjU5MTU1IDI3MS45OTNDMC40OTE4MzEgMjcxLjA3IDAuMzY1MDcgMjcwLjExMiAwLjI2MzY2MiAyNjkuMTg5QzAuMTMxODMxIDI2Ny40MzkgMC4wMzU0OTMgMjY1LjcyNiAwIDI2My45NzZWMTQuMzA4N0MwIDYuNDI5MyA2LjM5ODg3IDAgMTQuMzA4NyAwQzE3LjI3NDkgMCAyMC4wNDM0IDAuOTIyODE3IDIyLjMyIDIuNDM4ODdMNjYuMDcyNyAzMS4wMjU5QzY2LjMwNTkgMzEuMjIzNyA2Ni41NjQ1IDMxLjM5MSA2Ni44MzMyIDMxLjU1MzJDNzguMTQ1MyAzOS4yNzA0IDg1LjUzMjkgNTIuMjYwOCA4NS41MzI5IDY3LjAwMDZaIiBmaWxsPSJ1cmwoI3BhaW50Ml9saW5lYXJfMTY0N18xNjA2KSIvPgo8cGF0aCBvcGFjaXR5PSIwLjE1IiBkPSJNMjI4LjczNiAyNjUuODc4QzIyOC43MzYgMjY4LjY3NyAyMjguNDczIDI3MS4zNzkgMjI3Ljk4NiAyNzQuMDExQzIyNy44MzkgMjc0LjcxMSAyMjcuNjk3IDI3NS40MSAyMjcuNTI5IDI3Ni4xMUMyMjcuMjE1IDI3Ny4zNjMgMjI2Ljg4IDI3OC41NjkgMjI2LjQ3IDI3OS43NzZDMjI2LjI1MiAyODAuNDA1IDIyNi4wMzQgMjgxLjAyOCAyMjUuNzk1IDI4MS42MzJDMjI1LjU1MiAyODIuMjYxIDIyNS4yODggMjgyLjg2NCAyMjUuMDI1IDI4My40ODhDMjI0LjIyOSAyODUuMzIzIDIyMy4yODUgMjg3LjA4MyAyMjIuMjI2IDI4OC43NzFDMjIwLjg1MiAyOTAuOTkyIDIxOS4yODUgMjkzLjA2NiAyMTcuNTQ2IDI5NC45OTdDMjA5LjU2IDMwMy44MyAxODIuNDM4IDMxOS41NzkgMTcyLjQ0NCAzMjUuOTc4TDE1MC4yNTYgMzM5LjUzNkMxMzQgMzQ5LjU1NSAxMTguNjI3IDM1Ni42NDQgOTkuMjUyOCAzNTcuMTI1Qzk4LjMzNTEgMzU3LjE1MSA5Ny40NDI3IDM1Ny4xNzYgOTYuNTUwMyAzNTcuMTc2Qzk1LjI5NzkgMzU3LjE3NiA5NC4wNjU4IDM1Ny4xNTEgOTIuODMzNiAzNTcuMTA1QzYwLjAyMjkgMzU1Ljg1MyAzMS40MDU1IDMzOC4yMzggMTQuOTA2MyAzMTIuMjA2QzcuMzU2NDYgMzAwLjMxMSAyLjM2MjEgMjg2LjY1NyAwLjY3MzY0NSAyNzEuOTg4QzQuMjE3ODcgMjkyLjAzNiAyMS42OTA1IDMwNy4yMzcgNDIuNzUzMSAzMDcuMjM3QzUwLjEzNTYgMzA3LjIzNyA1Ny4wNjE4IDMwNS4zODIgNjMuMTE1OSAzMDIuMDk2QzYzLjE2MTUgMzAyLjA3MSA2My4yMTIyIDMwMi4wNDUgNjMuMjYyOSAzMDIuMDI1TDY1LjQzMzEgMzAwLjcyMkw3NC4yNjU4IDI5NS41MUw4NS41MDY5IDI4OC44NTJWMjg4LjUzOEw4Ni45NTcgMjg3LjY3MUwxODcuNTQ0IDIyOC4wNzhMMTk1LjI4NyAyMjMuNDk0TDE5Ni4wNTcgMjIzLjc1OEMxOTYuMDgzIDIyMy43NTggMTk2LjEyOCAyMjMuNzgzIDE5Ni4xNTQgMjIzLjc4M0MxOTguMzc0IDIyNC4zMzYgMjAwLjU0NSAyMjUuMDg2IDIwMi42MTggMjI2LjAwNEMyMDcuNDIgMjI4LjA3OCAyMTEuNzYgMjMxLjAyNCAyMTUuNDc3IDIzNC42MTlDMjE2Ljk3MyAyMzYuMDQ0IDIxOC4zNDcgMjM3LjU4NSAyMTkuNjI1IDIzOS4yMjhDMjIwLjcxIDI0MC42MDIgMjIxLjY5OCAyNDIuMDUyIDIyMi41OTEgMjQzLjU2OEMyMjYuNDkgMjUwLjA3MyAyMjguNzM2IDI1Ny43MjUgMjI4LjczNiAyNjUuODc4WiIgZmlsbD0idXJsKCNwYWludDNfbGluZWFyXzE2NDdfMTYwNikiLz4KPHBhdGggb3BhY2l0eT0iMC4xIiBkPSJNODUuNTMyOSA2Ny4wMDA2TDg1LjQ5NzUgMjg4Ljg0Mkw3NC4yNTYzIDI5NS41MDRMNjUuNDE4NiAzMDAuNzEyTDYzLjI0MzQgMzAyLjAzQzYzLjIwNzkgMzAyLjAzIDYzLjE0MiAzMDIuMDY1IDYzLjExMTUgMzAyLjA5NkM1Ny4wNDczIDMwNS4zNjEgNTAuMTIxMSAzMDcuMjQyIDQyLjczMzUgMzA3LjI0MkMyMS42NjU5IDMwNy4yNDIgNC4yMjM2NiAyOTIuMDQxIDAuNjU5MTU1IDI3MS45OTNDMC40OTE4MzEgMjcxLjA3IDAuMzY1MDcgMjcwLjExMiAwLjI2MzY2MiAyNjkuMTg5QzAuMTMxODMxIDI2Ny40MzkgMC4wMzU0OTMgMjY1LjcyNiAwIDI2My45NzZWMTQuMzA4N0MwIDYuNDI5MyA2LjM5ODg3IDAgMTQuMzA4NyAwQzE3LjI3NDkgMCAyMC4wNDM0IDAuOTIyODE3IDIyLjMyIDIuNDM4ODdMNjYuMDcyNyAzMS4wMjU5QzY2LjMwNTkgMzEuMjIzNyA2Ni41NjQ1IDMxLjM5MSA2Ni44MzMyIDMxLjU1MzJDNzguMTQ1MyAzOS4yNzA0IDg1LjUzMjkgNTIuMjYwOCA4NS41MzI5IDY3LjAwMDZaIiBmaWxsPSJ1cmwoI3BhaW50NF9saW5lYXJfMTY0N18xNjA2KSIvPgo8ZGVmcz4KPGxpbmVhckdyYWRpZW50IGlkPSJwYWludDBfbGluZWFyXzE2NDdfMTYwNiIgeDE9IjkyLjUwMTYiIHkxPSIxNTQuNTk5IiB4Mj0iMjQ5LjIxMiIgeTI9IjI0NS4wNzYiIGdyYWRpZW50VW5pdHM9InVzZXJTcGFjZU9uVXNlIj4KPHN0b3Agc3RvcC1jb2xvcj0iIzM3QkRGRiIvPgo8c3RvcCBvZmZzZXQ9IjAuMTgzMiIgc3RvcC1jb2xvcj0iIzMzQkZGRCIvPgo8c3RvcCBvZmZzZXQ9IjAuMzU3NiIgc3RvcC1jb2xvcj0iIzI4QzVGNSIvPgo8c3RvcCBvZmZzZXQ9IjAuNTI4IiBzdG9wLWNvbG9yPSIjMTVEMEU5Ii8+CjxzdG9wIG9mZnNldD0iMC41NDY4IiBzdG9wLWNvbG9yPSIjMTJEMUU3Ii8+CjxzdG9wIG9mZnNldD0iMC41OTAzIiBzdG9wLWNvbG9yPSIjMUNEMkU1Ii8+CjxzdG9wIG9mZnNldD0iMC43Njc5IiBzdG9wLWNvbG9yPSIjNDJEOERDIi8+CjxzdG9wIG9mZnNldD0iMC45MTA3IiBzdG9wLWNvbG9yPSIjNTlEQkQ2Ii8+CjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzYyRENENCIvPgo8L2xpbmVhckdyYWRpZW50Pgo8bGluZWFyR3JhZGllbnQgaWQ9InBhaW50MV9saW5lYXJfMTY0N18xNjA2IiB4MT0iMC42NjM1MDQiIHkxPSIyOTAuMzMxIiB4Mj0iMjI4LjczNSIgeTI9IjI5MC4zMzEiIGdyYWRpZW50VW5pdHM9InVzZXJTcGFjZU9uVXNlIj4KPHN0b3Agc3RvcC1jb2xvcj0iIzM5RDJGRiIvPgo8c3RvcCBvZmZzZXQ9IjAuMTUwMSIgc3RvcC1jb2xvcj0iIzM4Q0VGRSIvPgo8c3RvcCBvZmZzZXQ9IjAuMjkzMSIgc3RvcC1jb2xvcj0iIzM1QzNGQSIvPgo8c3RvcCBvZmZzZXQ9IjAuNDMyNyIgc3RvcC1jb2xvcj0iIzJGQjBGMyIvPgo8c3RvcCBvZmZzZXQ9IjAuNTQ2OCIgc3RvcC1jb2xvcj0iIzI5OUFFQiIvPgo8c3RvcCBvZmZzZXQ9IjAuNTgyNyIgc3RvcC1jb2xvcj0iIzI2OTJFQyIvPgo8c3RvcCBvZmZzZXQ9IjAuNzYzNSIgc3RvcC1jb2xvcj0iIzFBNkNGMSIvPgo8c3RvcCBvZmZzZXQ9IjAuOTA5IiBzdG9wLWNvbG9yPSIjMTM1NUY0Ii8+CjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzEwNENGNSIvPgo8L2xpbmVhckdyYWRpZW50Pgo8bGluZWFyR3JhZGllbnQgaWQ9InBhaW50Ml9saW5lYXJfMTY0N18xNjA2IiB4MT0iNDIuNzY2IiB5MT0iMzEwLjM3OCIgeDI9IjQyLjc2NiIgeTI9IjUuNDEwNjQiIGdyYWRpZW50VW5pdHM9InVzZXJTcGFjZU9uVXNlIj4KPHN0b3Agc3RvcC1jb2xvcj0iIzFCNDhFRiIvPgo8c3RvcCBvZmZzZXQ9IjAuMTIyMSIgc3RvcC1jb2xvcj0iIzFDNTFGMCIvPgo8c3RvcCBvZmZzZXQ9IjAuMzIxMiIgc3RvcC1jb2xvcj0iIzFFNjlGNSIvPgo8c3RvcCBvZmZzZXQ9IjAuNTY3NiIgc3RvcC1jb2xvcj0iIzIxOTBGQiIvPgo8c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMyNkI4RjQiLz4KPC9saW5lYXJHcmFkaWVudD4KPGxpbmVhckdyYWRpZW50IGlkPSJwYWludDNfbGluZWFyXzE2NDdfMTYwNiIgeDE9IjQ1Ljk5NjYiIHkxPSIzNDYuNjE4IiB4Mj0iMTg2Ljc0MyIgeTI9IjIwNS44NzIiIGdyYWRpZW50VW5pdHM9InVzZXJTcGFjZU9uVXNlIj4KPHN0b3Agc3RvcC1jb2xvcj0id2hpdGUiLz4KPHN0b3Agb2Zmc2V0PSIwLjM3MjYiIHN0b3AtY29sb3I9IiNGREZERkQiLz4KPHN0b3Agb2Zmc2V0PSIwLjUwNjkiIHN0b3AtY29sb3I9IiNGNkY2RjYiLz4KPHN0b3Agb2Zmc2V0PSIwLjYwMjYiIHN0b3AtY29sb3I9IiNFQkVCRUIiLz4KPHN0b3Agb2Zmc2V0PSIwLjY4IiBzdG9wLWNvbG9yPSIjREFEQURBIi8+CjxzdG9wIG9mZnNldD0iMC43NDYzIiBzdG9wLWNvbG9yPSIjQzRDNEM0Ii8+CjxzdG9wIG9mZnNldD0iMC44MDUiIHN0b3AtY29sb3I9IiNBOEE4QTgiLz4KPHN0b3Agb2Zmc2V0PSIwLjg1ODEiIHN0b3AtY29sb3I9IiM4ODg4ODgiLz4KPHN0b3Agb2Zmc2V0PSIwLjkwNjkiIHN0b3AtY29sb3I9IiM2MjYyNjIiLz4KPHN0b3Agb2Zmc2V0PSIwLjk1MjMiIHN0b3AtY29sb3I9IiMzNzM3MzciLz4KPHN0b3Agb2Zmc2V0PSIwLjk5MjYiIHN0b3AtY29sb3I9IiMwOTA5MDkiLz4KPHN0b3Agb2Zmc2V0PSIxIi8+CjwvbGluZWFyR3JhZGllbnQ+CjxsaW5lYXJHcmFkaWVudCBpZD0icGFpbnQ0X2xpbmVhcl8xNjQ3XzE2MDYiIHgxPSI0Mi43NjYiIHkxPSIwIiB4Mj0iNDIuNzY2IiB5Mj0iMzA3LjIzOSIgZ3JhZGllbnRVbml0cz0idXNlclNwYWNlT25Vc2UiPgo8c3RvcCBzdG9wLWNvbG9yPSJ3aGl0ZSIvPgo8c3RvcCBvZmZzZXQ9IjAuMzcyNiIgc3RvcC1jb2xvcj0iI0ZERkRGRCIvPgo8c3RvcCBvZmZzZXQ9IjAuNTA2OSIgc3RvcC1jb2xvcj0iI0Y2RjZGNiIvPgo8c3RvcCBvZmZzZXQ9IjAuNjAyNiIgc3RvcC1jb2xvcj0iI0VCRUJFQiIvPgo8c3RvcCBvZmZzZXQ9IjAuNjgiIHN0b3AtY29sb3I9IiNEQURBREEiLz4KPHN0b3Agb2Zmc2V0PSIwLjc0NjMiIHN0b3AtY29sb3I9IiNDNEM0QzQiLz4KPHN0b3Agb2Zmc2V0PSIwLjgwNSIgc3RvcC1jb2xvcj0iI0E4QThBOCIvPgo8c3RvcCBvZmZzZXQ9IjAuODU4MSIgc3RvcC1jb2xvcj0iIzg4ODg4OCIvPgo8c3RvcCBvZmZzZXQ9IjAuOTA2OSIgc3RvcC1jb2xvcj0iIzYyNjI2MiIvPgo8c3RvcCBvZmZzZXQ9IjAuOTUyMyIgc3RvcC1jb2xvcj0iIzM3MzczNyIvPgo8c3RvcCBvZmZzZXQ9IjAuOTkyNiIgc3RvcC1jb2xvcj0iIzA5MDkwOSIvPgo8c3RvcCBvZmZzZXQ9IjEiLz4KPC9saW5lYXJHcmFkaWVudD4KPC9kZWZzPgo8L3N2Zz4K';

    /* ---------- 搜索引擎配置（写死，用户只能二选一） ----------
       搜索地址按分类分开，联想接口独立配置，两者可交叉组合。 */
    var EC = window.OverseasEngines;
    if (!EC) throw new Error('engines.js 未加载');
    var ENGINES = EC.engines;
    var SEARCH_IDS = EC.searchIds;
    var SUGGEST_IDS = EC.suggestIds;

    var ICONS = EC.icons;

    /* 分类字段的取用规则：分类没写的字段由服务级兜底，所以新增分类通常只写 label + icon */
    function catKeys(e) { return Object.keys(e.categories); }
    function catDef(e, key) { return e.categories[key] || e.categories[catKeys(e)[0]]; }
    function catBase(e, key) { return catDef(e, key).base || e.base || ''; }
    function catPlaceholder(e, key) {
      var c = catDef(e, key);
      var t = c.placeholder || e.placeholder || '在 {name} 中搜索';
      // {name} = 服务商全名，写在 engines.js 的 vendor 里；文案里不写死名字
      return t.replace(/\{name\}/g, e.vendor || e.name || '');
    }
    function catIcon(e, key) { return ICONS[catDef(e, key).icon] || ''; }
    function catNoTranslate() { return !!catDef(eng('engine'), currentCat).noTranslate; }

    var EXT_KEY = 'extSearchConfig';
    var BING_LOGO_SRC = '';
    var extCfg = { engine: 'bing', suggest: 'bing', quickSwitchEnabled: true, quickSwitch: null };

    function eng(which) {
      var id = which === 'suggest' ? extCfg.suggest : extCfg.engine;
      return ENGINES[id] || ENGINES.bing;
    }

    function searchBase() {
      var e = eng('engine');
      return catBase(e, e.categories[currentCat] ? currentCat : catKeys(e)[0]);
    }

    // 分类按钮：键名、文案、图标三样一起换；换引擎后原分类不存在则回落第一项
    var catNavEl = document.getElementById('categories');
    var catPrevEl = document.getElementById('catPrev');
    var catNextEl = document.getElementById('catNext');
    var searchToolsEl = document.querySelector('.fit-row');

    function renderCategories() {
      var e = eng('engine');
      if (!catNavEl) return;
      if (!e.categories[currentCat]) currentCat = catKeys(e)[0];
      // 一次重建，顺序 = 配置里 categories 的键序；置顶只在溢出时由 syncCatLayout 调整
      catNavEl.innerHTML = catKeys(e).map(function (key) {
        var on = key === currentCat;
        return '<button class="cat' + (on ? ' active' : '') + '" type="button" data-cat="' + key +
          '" role="tab" aria-selected="' + (on ? 'true' : 'false') + '">' +
          catIcon(e, key) + catDef(e, key).label + '</button>';
      }).join('');
      catNavEl.scrollLeft = 0;
      syncCatLayout();
    }

    // 按给定顺序重排现有按钮；移动节点不会丢失事件委托
    function applyCatOrder(keys) {
      if (!catNavEl) return;
      var byKey = {};
      [].forEach.call(catNavEl.querySelectorAll('.cat'), function (b) {
        byKey[b.getAttribute('data-cat')] = b;
      });
      keys.forEach(function (k) { if (byKey[k]) catNavEl.appendChild(byKey[k]); });
    }

    function updateCatArrows() {
      if (!catNavEl || !catPrevEl || !catNextEl) return;
      var max = catNavEl.scrollWidth - catNavEl.clientWidth;
      var atStart = catNavEl.scrollLeft <= 1;
      var atEnd = catNavEl.scrollLeft >= max - 1;
      // 到顶就隐藏该侧按钮；没有溢出时两端都为真，两个都隐藏
      catPrevEl.hidden = atStart;
      catNextEl.hidden = atEnd;
    }

    // 溢出时把当前类别置顶并回到开头；不溢出时恢复引擎原始顺序
    /* 行内可选文字：放不下就整段收起（CSS 没有「放得下吗」的查询，只能实测一次）。
       契约：容器加 .fit-row，其中可收起的文字块加 .fit-label。
       这里把每个子块临时置成 max-content 量出它想要的宽度，累加后与行宽比较——
       子块内部是什么结构（可滚动的类别条、带展开国旗的开关）都不用知道。
       组件不写任何宽度计算；文字、类别数量、字号变化都不用改这里。 */
    function naturalWidth(el) {
      var w = el.style.width, f = el.style.flex;
      el.style.flex = 'none';
      el.style.width = 'max-content';
      var n = el.getBoundingClientRect().width;
      el.style.width = w;
      el.style.flex = f;
      return n;
    }

    function fitOptionalText(row) {
      if (!row || !row.querySelector('.fit-label')) return;
      // 先回到"带文字"的布局再量，保证判定只取决于内容与行宽，不会自己来回翻
      row.classList.remove('is-compact');
      var kids = row.children;
      if (!kids.length) return;
      var gap = parseFloat(window.getComputedStyle(row).columnGap) || 0;
      var need = gap * (kids.length - 1);
      for (var i = 0; i < kids.length; i++) need += naturalWidth(kids[i]);
      row.classList.toggle('is-compact', need > row.clientWidth + 1);
    }

    function syncCatLayout() {
      if (!catNavEl) return;
      var e = eng('engine');
      // 先按“没有箭头”的宽度判断，避免箭头自身把类别挤成溢出
      if (catPrevEl) catPrevEl.hidden = true;
      if (catNextEl) catNextEl.hidden = true;
      // 再决定可选文字收不收：这一步会改变类别栏可用宽度，必须在量溢出之前
      fitOptionalText(searchToolsEl);
      var overflow = catNavEl.scrollWidth > catNavEl.clientWidth + 1;

      var keys = catKeys(e);
      if (overflow && keys.indexOf(currentCat) > 0) {
        keys = [currentCat].concat(keys.filter(function (k) { return k !== currentCat; }));
      }
      applyCatOrder(keys);
      catNavEl.scrollLeft = 0;
      updateCatArrows();
    }

    function scrollCats(dir) {
      if (!catNavEl) return;
      var step = Math.max(96, Math.round(catNavEl.clientWidth * 0.7));
      if (catNavEl.scrollBy) catNavEl.scrollBy({ left: dir * step, behavior: 'smooth' });
      else catNavEl.scrollLeft += dir * step;
    }

    if (catPrevEl) {
      catPrevEl.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        scrollCats(-1);
      });
    }
    if (catNextEl) {
      catNextEl.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        scrollCats(1);
      });
    }
    if (catNavEl) {
      catNavEl.addEventListener('scroll', updateCatArrows, { passive: true });
    }

    // 宽度变化或字体加载完成后重新判断是否溢出
    var catSyncTimer = null;
    window.addEventListener('resize', function () {
      clearTimeout(catSyncTimer);
      catSyncTimer = setTimeout(syncCatLayout, 120);
    });
    if (document.fonts && document.fonts.ready && document.fonts.ready.then) {
      document.fonts.ready.then(function () { syncCatLayout(); });
    }

    function applyEngine() {
      var e = eng('engine');
      var logo = document.getElementById('search-logo');
      if (logo) {
        // 左侧图标只看搜索引擎；Bing 的原图标在初始化时存进 BING_LOGO_SRC
        logo.src = e.logo || BING_LOGO_SRC;
        logo.alt = e.name;
        // 深色模式下给偏暗的图标提亮，否则图形会与背景融在一起
        logo.classList.toggle('is-dark-mark', !!e.darkLogo);
      }
      if (heroLogo) {
        // 首页与可访问名称也随引擎走，中键/右键打开不会落回 Bing
        heroLogo.href = e.home || 'https://cn.bing.com/';
        heroLogo.title = (e.vendor || e.label) + ' 首页';
        heroLogo.setAttribute('aria-label', (e.vendor || e.label) + ' 首页');
      }
      renderCategories();
      updatePlaceholder();
      syncQuickSwitch();
    }

    /* ---------- 快速切换搜索引擎：点击搜索框左侧 Logo，向右展开常用引擎的圆形选项条 ----------
       交互与视觉照搬多语言搜索的容器 + 折叠条：容器 .engine-tools，按钮 .engine-switch，
       选项条 .engine-picker（0 宽 → 向右展开），选项 .engine-opt（圆形 24px）。 */
    var QUICK_DEFAULT = ['bing', 'google', 'baidu'];
    var QUICK_MAX = 3;
    var engineTools = document.getElementById('engineTools');
    var engineBtn = document.getElementById('engineBtn');
    var enginePicker = document.getElementById('enginePicker');

    // 候选只取搜索引擎（SEARCH_IDS），不是联想来源；去重并最多三个
    function quickCandidates() {
      if (extCfg.quickSwitchEnabled === false) return [];
      var src = (Array.isArray(extCfg.quickSwitch) && extCfg.quickSwitch.length) ? extCfg.quickSwitch : QUICK_DEFAULT;
      var out = [];
      for (var i = 0; i < src.length && out.length < QUICK_MAX; i++) {
        var id = src[i];
        if (SEARCH_IDS.indexOf(id) >= 0 && out.indexOf(id) < 0) out.push(id);
      }
      return out;
    }

    function renderEnginePicker(list) {
      if (!enginePicker) return;
      // 当前引擎不在常用列表里时没有可高亮的项，避免三个选项全都显成暗淡态
      if (engineTools) engineTools.classList.toggle('no-current', list.indexOf(extCfg.engine) < 0);
      enginePicker.innerHTML = list.map(function (id) {
        var e = ENGINES[id];
        var logo = e.logo || BING_LOGO_SRC;
        return '<button class="engine-opt" type="button" role="radio" data-engine="' + id + '"'
          + ' aria-checked="' + (id === extCfg.engine ? 'true' : 'false') + '"'
          + ' aria-label="切换到' + e.label + '" title="' + e.label + '">'
          + '<img src="' + logo + '" alt=""'
          + (e.darkLogo ? ' class="is-dark-mark"' : '') + '></button>';
      }).join('');
    }

    function closeEngineMenu() {
      if (!engineTools || !engineTools.classList.contains('is-open')) return;
      engineTools.classList.remove('is-open');
      if (engineBtn) engineBtn.setAttribute('aria-expanded', 'false');
    }

    function syncQuickSwitch() {
      var list = quickCandidates();
      // 功能关闭或有效候选不足两个时回到普通标识：无容器框、按钮不可点
      var usable = list.length >= 2;
      if (engineTools) engineTools.classList.toggle('is-off', !usable);
      if (engineBtn) {
        engineBtn.disabled = !usable;
        engineBtn.title = usable ? '切换搜索引擎' : '';
        engineBtn.setAttribute('aria-label', usable ? '切换搜索引擎，当前 ' + eng('engine').name : '搜索引擎');
      }
      renderEnginePicker(list);
      if (!usable) closeEngineMenu();
    }

    function openEngineMenu() {
      if (!engineBtn || engineBtn.disabled || !engineTools) return;
      closeSug();
      renderEnginePicker(quickCandidates());
      engineTools.classList.add('is-open');
      engineBtn.setAttribute('aria-expanded', 'true');
    }

    function toggleEngineMenu() {
      if (!engineTools) return;
      if (engineTools.classList.contains('is-open')) closeEngineMenu();
      else openEngineMenu();
    }

    function switchEngineTo(id) {
      closeEngineMenu();
      if (SEARCH_IDS.indexOf(id) < 0 || id === extCfg.engine) return;
      extCfg.engine = id;
      applyEngine();
      try {
        // 只改引擎字段，其余扩展搜索配置（联想来源、快速切换等）原样保留
        chrome.storage.local.get([EXT_KEY], function (res) {
          var cfg = Object.assign({}, (res && res[EXT_KEY]) || {}, { newtabEngine: id });
          chrome.storage.local.set({ [EXT_KEY]: cfg }, function () { void chrome.runtime.lastError; });
        });
      } catch (e) {}
      if (input) input.focus();
    }

    if (engineBtn) {
      engineBtn.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        toggleEngineMenu();
      });
    }
    if (enginePicker) {
      enginePicker.addEventListener('click', function (e) {
        var opt = e.target && e.target.closest ? e.target.closest('.engine-opt') : null;
        if (!opt) return;
        e.preventDefault();
        e.stopPropagation();
        switchEngineTo(opt.getAttribute('data-engine'));
      });
      enginePicker.addEventListener('keydown', function (e) {
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
        var opts = [].slice.call(enginePicker.querySelectorAll('.engine-opt'));
        var idx = opts.indexOf(document.activeElement);
        if (idx < 0) return;
        e.preventDefault();
        var next = (idx + (e.key === 'ArrowRight' ? 1 : -1) + opts.length) % opts.length;
        opts[next].focus();
      });
    }
    document.addEventListener('click', function (e) {
      if (!e.target || !e.target.closest) return;
      if (!e.target.closest('#engineTools')) closeEngineMenu();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape' || !engineTools || !engineTools.classList.contains('is-open')) return;
      closeEngineMenu();
      if (engineBtn) engineBtn.focus();
    });

    var timer = null, seq = 0, items = [], active = -1, MIN_ROWS = 5;

    // 搜索类别只决定 Bing vertical；翻译目标语言由红绿灯按钮独立选择
    var currentCat = 'web';
    // 目标语言从 中/英/日/韩 四选三：排除当前识别出的源语言，避免源/目标重复。
    // 空串表示未开启多语言搜索；源语言始终自动检测。
    var TARGET_KEY = 'bing-ntp-target-lang';
    var LANG_ORDER = ['zh', 'en', 'ja', 'ko'];
    var FLAGS = {
      zh: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect width="24" height="24" fill="#de2910"/><path fill="#ffde00" d="M6 2.8 6.8 4.9 9 5 7.3 6.4 7.9 8.6 6 7.3 4.1 8.6 4.7 6.4 3 5 5.2 4.9Z"/><g fill="#ffde00"><circle cx="10.6" cy="3.3" r=".9"/><circle cx="12.6" cy="5.2" r=".9"/><circle cx="12.6" cy="8" r=".9"/><circle cx="10.6" cy="9.9" r=".9"/></g></svg>',
      en: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect width="24" height="24" fill="#012169"/><path d="M0 0 24 24M24 0 0 24" stroke="#fff" stroke-width="5"/><path d="M0 0 24 24M24 0 0 24" stroke="#c8102e" stroke-width="2.5"/><path d="M12 0v24M0 12h24" stroke="#fff" stroke-width="8"/><path d="M12 0v24M0 12h24" stroke="#c8102e" stroke-width="4.5"/></svg>',
      ja: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect width="24" height="24" fill="#fff"/><circle cx="12" cy="12" r="6.4" fill="#bc002d"/></svg>',
      ko: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect width="24" height="24" fill="#fff"/><circle cx="12" cy="12" r="6" fill="#cd2e3a"/><path d="M12 6a6 6 0 0 0 0 12 3 3 0 0 1 0-6 3 3 0 0 0 0-6Z" fill="#0047a0"/><g stroke="#000" stroke-width="1.1"><path d="M4.5 3.5h5M5.8 5.1h3.5M4.5 6.7h5"/><path d="M14.5 3.5h5M15.8 5.1h3.5M14.5 6.7h5"/><path d="M4.5 17.3h5M5.8 18.9h3.5M4.5 20.5h5"/><path d="M14.5 17.3h5M15.8 18.9h3.5M14.5 20.5h5"/></g></svg>'
    };
    var TARGETS = {
      zh: { short: '中', name: '简体中文' },
      en: { short: '英', name: '英语' },
      ja: { short: '日', name: '日语' },
      ko: { short: '韩', name: '韩语' }
    };
    var targetLang = (function () {
      try {
        var v = localStorage.getItem(TARGET_KEY);
        return TARGETS[v] ? v : '';
      } catch (e) { return ''; }
    })();
    var langSearch = !!targetLang; // 兼容原有“是否开启”判断
    var langBtn = document.getElementById('lang-switch');
    var langTools = document.getElementById('lang-tools');
    var langPicker = document.getElementById('lang-picker');
    var langBtns = [];

    var INDEX_API = 'https://index-translate.bilibili.com/v1/chat/completions';
    var trBox = document.getElementById('translate-result');
    var trText = document.getElementById('tr-text');
    var trDir = document.getElementById('tr-direction');
    var trCopy = document.getElementById('tr-copy');
    var transSeq = 0;

    // 译文不再用独立卡片，而是作为联想下拉的首项：
    // lastTranslationState = pending / done / error
    var lastTranslation = '';
    var lastTranslationState = 'idle';
    var sugItems = []; // 当前输入框对应的 Bing 联想词（译文只是插入首项，不改变查询词）

    // Index-Translate 是哔哩哔哩公开的免费翻译接口（兼容 OpenAI、无需密钥）。
    // 它的网关会对浏览器扩展来源（Origin: chrome-extension://...）返回 412；
    // 官方接入说明对浏览器插件建议经本地桥接代理调用，代理转发时不带 Origin。
    // 这里用 DNR 在发送前移除本扩展发往该接口的 POST 请求的 Origin，与官方调用示例一致。
    var DNR_RULE_ID = 93001;
    var dnrReady = null;
    function indexOriginRule(withInitiator) {
      var condition = {
        urlFilter: '||index-translate.bilibili.com^',
        requestMethods: ['post']
      };
      // 扩展自身脚本发起的请求，initiator 就是本扩展 ID。
      // 只写 urlFilter 时实测会出现「规则已在库里、请求却仍带 Origin」的情况，
      // 显式带上 initiatorDomains 才能稳定命中。
      try {
        if (withInitiator && chrome.runtime && chrome.runtime.id) {
          condition.initiatorDomains = [chrome.runtime.id];
        }
      } catch (e) {}
      return {
        id: DNR_RULE_ID,
        priority: 1,
        action: {
          type: 'modifyHeaders',
          requestHeaders: [{ header: 'Origin', operation: 'remove' }]
        },
        condition: condition
      };
    }
    function installIndexOriginRule(withInitiator) {
      return chrome.declarativeNetRequest.updateDynamicRules({
        removeRuleIds: [DNR_RULE_ID],
        addRules: [indexOriginRule(withInitiator)]
      });
    }
    function ensureIndexOriginRule() {
      var api = window.chrome && chrome.declarativeNetRequest;
      if (!api || !api.updateDynamicRules) {
        dnrReady = Promise.resolve(false);
        return dnrReady;
      }
      if (dnrReady) return dnrReady;
      dnrReady = installIndexOriginRule(true).then(function () { return true; }, function () {
        // 不退回纯 urlFilter：那条规则会去掉所有来源发往该主机的 Origin，
        // 作用域超出本扩展。装不上就按未就绪处理，由翻译流程给出提示。
        return false;
      }).then(function (ok) {
        if (!ok) dnrReady = null; // 失败不缓存，下次翻译重新尝试
        return ok;
      });
      return dnrReady;
    }

    // 普通搜索：按给定词直接跳转 Bing
    function searchWord(word) {
      var q = String(word || '').trim();
      if (!q) { input.focus(); return; }
      var e = eng('engine');
      var cat = e.categories[currentCat] ? currentCat : catKeys(e)[0];
      var suffix = typeof e.suffix === 'function' ? e.suffix(cat) : (e.suffix || '');
      location.href = searchBase() + encodeURIComponent(q) + suffix;
    }

    // 提交路径（回车 / 点 Logo / 点搜索按钮）：只处理搜索框里的文字。
    // 绝不接收联想词参数，避免“词没上屏却先翻译了它”。
    function go() {
      var q = input.value.trim();
      if (!q) { input.focus(); return; }
      if (langSearch && currentCat !== 'dict') { translate(q); return; }
      searchWord(q);
    }

    // 快捷方式要让位给联想下拉（译文已作为首项融入其中）
    function updateShortcutsVisibility() {
      var wrap = document.getElementById('shortcuts');
      if (!wrap) return;
      var tr = document.getElementById('translate-result');
      wrap.hidden = !sug.hidden || !!(tr && !tr.hidden);
    }

    function hideTranslateResult() {
      if (!trBox) return;
      transSeq++; // 作废尚未返回的翻译请求
      trBox.hidden = true;
      if (trText) { trText.textContent = ''; trText.className = 'tr-text'; }
      lastTranslation = '';
      lastTranslationState = 'idle';
      lastDirBadge = '';
      updateShortcutsVisibility();
    }

    function updatePlaceholder() {
      var e = eng('engine');
      var cat = e.categories[currentCat] ? currentCat : catKeys(e)[0];
      var text = langSearch
        ? '输入内容，回车翻译为' + TARGETS[targetLang].name
        : catPlaceholder(e, cat);
      input.placeholder = text;
      input.setAttribute('aria-label', text);
    }

    function sourceLang() { return detectSourceLang(input.value); }

    // 默认目标延续原有逻辑：其他语言译为中文，中文译为英语
    function defaultTarget() { return sourceLang() === 'zh' ? 'en' : 'zh'; }

    // 四种语言排除源语言后剩三个；源语言无法识别时默认显示 中/英/日
    function visibleTargets() {
      var src = sourceLang();
      if (src === 'other') return ['zh', 'en', 'ja'];
      return LANG_ORDER.filter(function (l) { return l !== src; });
    }

    // 源语言变化后若原目标已被排除，自动回退到默认目标，保证源/目标不重复
    function reconcileTarget() {
      if (!targetLang) return;
      if (visibleTargets().indexOf(targetLang) < 0) {
        targetLang = defaultTarget();
        try { localStorage.setItem(TARGET_KEY, targetLang); } catch (e) {}
        hideTranslateResult();
      }
    }

    function updateLangButtons() {
      if (!langPicker) return;
      var langs = visibleTargets();
      var html = '';
      for (var i = 0; i < langs.length; i++) {
        var l = langs[i];
        html += '<button class="lang-opt" type="button" data-lang="' + l + '" role="radio"'
          + ' aria-checked="' + (l === targetLang ? 'true' : 'false') + '"'
          + ' aria-label="翻译为' + TARGETS[l].name + '" title="' + TARGETS[l].name + '">'
          + FLAGS[l] + '</button>';
      }
      langPicker.innerHTML = html;
      langBtns = langPicker.querySelectorAll('.lang-opt');
      for (var j = 0; j < langBtns.length; j++) {
        (function (btn) {
          btn.disabled = catNoTranslate() || !langSearch; // 折叠隐藏的按钮不可聚焦
          btn.addEventListener('click', function (e) {
            e.preventDefault();
            e.stopPropagation();
            if (btn.disabled) return;
            var lang = btn.getAttribute('data-lang');
            setTargetLang(lang === targetLang ? '' : lang); // 再次点击已选语言 = 关闭
            input.focus();
            requestSug();
          });
        })(langBtns[j]);
      }
    }

    function syncLangUI() {
      if (langBtn) {
        langBtn.setAttribute('aria-checked', langSearch ? 'true' : 'false');
        langBtn.disabled = catNoTranslate();
      }
      // 关闭多语言搜索时折叠国旗按钮；开启时随容器一起向右展开
      if (langTools) {
        var wasOn = langTools.classList.contains('is-on');
        if (langSearch) langTools.classList.add('is-on');
        else langTools.classList.remove('is-on');
        // 国旗展开/收起会改变这一行的可用宽度（窄屏下文字还会整段隐藏），
        // 等过渡结束后重新判断类别栏是否需要滚动箭头
        if (wasOn !== langSearch) setTimeout(syncCatLayout, 260);
      }
      reconcileTarget();
      updateLangButtons();
    }

    // 选择目标语言；传空串或再次点击已选语言即关闭多语言搜索。词典类别不支持。
    function setTargetLang(lang) {
      if (lang && catNoTranslate()) return;
      if (lang && !TARGETS[lang]) return;
      targetLang = lang || '';
      langSearch = !!targetLang;
      try { localStorage.setItem(TARGET_KEY, targetLang); } catch (e) {}
      syncLangUI();
      hideTranslateResult();
      closeSug();
      updatePlaceholder();
    }

    function setCategory(cat) {
      if (!eng('engine').categories[cat]) return;
      currentCat = cat;
      var btns = document.querySelectorAll('.cat');
      for (var i = 0; i < btns.length; i++) {
        var on = btns[i].getAttribute('data-cat') === cat;
        btns[i].classList.toggle('active', on);
        btns[i].setAttribute('aria-selected', on ? 'true' : 'false');
      }
      syncLangUI();
      if (cat === 'dict' && langSearch) setTargetLang('');
      updatePlaceholder();
      hideTranslateResult();
      closeSug();
      // 溢出时把刚选中的类别移到第一位；宽度足够时不改变顺序
      syncCatLayout();
      input.focus();
    }

    // 轻量源语言检测：参考官方 Demo 的 source_lang=auto 语义。
    // 目标语言不再由此推断，而是用户从红绿灯按钮中显式选择。
    // 日文假名 / 韩文优先于汉字判断，避免把日文汉字误判成中文。
    function detectSourceLang(s) {
      var text = String(s);
      if (/[\u3040-\u30ff]/.test(text)) return 'ja';
      if (/[\uac00-\ud7af]/.test(text)) return 'ko';
      if (/[\u3400-\u9fff\uf900-\ufaff]/.test(text)) return 'zh';
      if (/[A-Za-z]/.test(text)) return 'en';
      return 'other';
    }

    var SRC_LABEL = { zh: '中', en: '英', ja: '日', ko: '韩', other: '自动检测' };
    var SRC_SHORT = { zh: '中', en: '英', ja: '日', ko: '韩', other: '自动' };
    var SRC_NAME = { zh: '中文', en: '英文', ja: '日文', ko: '韩文' };
    var lastDirBadge = ''; // 译文首项 Tag：源语言自动检测 + 用户所选目标，如 中译英 / 英译日

    function stripThink(text) {
      text = String(text);
      var i = text.indexOf('</think>');
      if (i >= 0) text = text.slice(i + 8);
      return text.replace(/^<think>/, '').trim();
    }

    function translate(q) {
      // 兜底：即使输入未触发 input 事件，也保证目标语言不与源语言重复
      reconcileTarget();
      var seq = ++transSeq;
      var src = detectSourceLang(q);
      var tgt = TARGETS[targetLang] || TARGETS[defaultTarget()];
      var targetName = tgt.name;
      lastDirBadge = (SRC_SHORT[src] || SRC_SHORT.other) + '译' + tgt.short;
      if (trDir) {
        trDir.textContent = (SRC_LABEL[src] || SRC_LABEL.other) + ' → ' + targetName;
      }
      // 不收起原文联想：翻译期间保留原输入对应的联想词，只把译文插到首项
      lastTranslation = '翻译中…';
      lastTranslationState = 'pending';
      render(sugItems);

      var srcName = SRC_NAME[src];
      var prompt = '请将以下' + (srcName ? srcName : '') + '文本翻译为' + targetName
        + '，直接输出翻译结果，不要进行任何解释。\n\n' + q;
      var ctrl = typeof AbortController === 'function' ? new AbortController() : null;
      var opts = {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'Index-Translate-35B-A3B',
          messages: [{ role: 'user', content: prompt }],
          temperature: 0,
          max_tokens: 1024,
          chat_template_kwargs: { enable_thinking: false }
        })
      };
      if (ctrl) opts.signal = ctrl.signal;

      // 先装好 DNR 规则，再发请求，避免首条翻译仍带扩展 Origin 被网关拒绝
      ensureIndexOriginRule().then(function (dnrOk) {
        if (seq !== transSeq) return;
        var to = setTimeout(function () { if (ctrl) ctrl.abort(); }, 30000);
        // 412 = 规则没赶上/未生效（Origin 仍被带出）：重装规则后重试一次
        function attemptFetch(retried) {
          return fetch(INDEX_API, opts).then(function (r) {
            if (!r.ok) {
              var e = new Error('HTTP ' + r.status);
              e.status = r.status;
              throw e;
            }
            return r.json();
          }).catch(function (err) {
            if (err && err.status === 412 && !retried) {
              dnrReady = null;
              return ensureIndexOriginRule().then(function () {
                return new Promise(function (ok) { setTimeout(ok, 400); });
              }).then(function () {
                if (seq !== transSeq) throw err;
                return attemptFetch(true);
              });
            }
            throw err;
          });
        }
        return attemptFetch(false).then(function (data) {
          clearTimeout(to);
          if (seq !== transSeq) return;
          var c = data && data.choices && data.choices[0];
          var text = c && c.message && c.message.content;
          if (!text) throw new Error('空结果');
          var clean = stripThink(text);
          if (trText) trText.textContent = clean;
          lastTranslation = clean;
          lastTranslationState = 'done';
          render(sugItems);        // 只插译文首项，联想词仍是原文的
        }).catch(function (err) {
          clearTimeout(to);
          if (seq !== transSeq) return;
          var msg = err && err.message ? err.message : '网络错误';
          if (msg === 'HTTP 412') {
            msg += dnrOk ? '（翻译服务暂时拒绝请求，请稍后重试）' : '（请重新加载扩展后重试）';
          }
          var errText = '翻译失败：' + msg;
          if (trText) trText.textContent = errText;
          lastTranslation = errText;
          lastTranslationState = 'error';
          render(sugItems);
        });
      });
    }

    if (trCopy) {
      trCopy.addEventListener('click', function () {
        if (!trText || trText.classList.contains('pending')) return;
        var text = trText.textContent || '';
        if (!text) return;
        function done() {
          trCopy.textContent = '已复制';
          setTimeout(function () { trCopy.textContent = '复制'; }, 1200);
        }
        function legacy() {
          var ta = document.createElement('textarea');
          ta.value = text;
          ta.style.position = 'fixed';
          ta.style.opacity = '0';
          document.body.appendChild(ta);
          ta.select();
          try { document.execCommand('copy'); done(); } catch (e) {}
          document.body.removeChild(ta);
        }
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(done, legacy);
        } else {
          legacy();
        }
      });
    }

    (function () {
      // 分类按钮数量随引擎变化，用委托，动态生成的按钮同样有效
      var navCats = document.querySelector('.categories');
      if (navCats) {
        navCats.addEventListener('click', function (e) {
          var btn = e.target.closest ? e.target.closest('.cat') : null;
          if (!btn || !navCats.contains(btn)) return;
          e.preventDefault();
          e.stopPropagation();
          setCategory(btn.getAttribute('data-cat'));
        });
      }
      if (langBtn) {
        langBtn.addEventListener('click', function (e) {
          e.preventDefault();
          e.stopPropagation();
          if (langBtn.disabled) return;
          // 点亮开关：沿用现有默认逻辑（非中文→中文，中文→英语）
          setTargetLang(targetLang ? '' : defaultTarget());
          input.focus();
          requestSug();
        });
      }
      syncLangUI();
    })();

    function closeSug() {
      // 同时清掉待触发的定时器和尚未返回的联想请求，
      // 否则它们会在翻译开始后“晚到”，把下拉重新展开并干扰译文首项。
      clearTimeout(timer);
      timer = null;
      seq++;
      sug.hidden = true;
      input.setAttribute('aria-expanded', 'false');
      input.removeAttribute('aria-activedescendant');
      sug.innerHTML = '';
      sug.style.maxHeight = '';
      items = [];
      active = -1;
      // 联想收起后恢复快捷方式
      updateShortcutsVisibility();
    }

    // 选中任意联想项（含译文首项）：一律先上屏，再按新文字刷新联想。
    // 这里不翻译、不搜索——是否翻译由随后回车决定，避免“词没进框却已经翻译”。
    function pickSuggestion(word) {
      var q = String(word || '').trim();
      if (!q) { input.focus(); return; }
      input.value = q;
      hideTranslateResult(); // 旧译文（含在途请求）立即失效
      closeSug();
      input.focus();
      requestSug();          // 走通用联想逻辑，查询词就是刚上屏的文字
    }
    function pickTranslation() { pickSuggestion(lastTranslation); }

    // 译文出现后再次回车 = 确认搜索：搜索用户原本输入的词，
    // 不把译文当作默认查询词；译文只有被主动点击/选中时才上屏。
    function confirmSearch() {
      // 统一走 searchWord：引擎的 suffix（AI抖音的 pd 分类参数）不会在这里漏掉
      searchWord(input.value.trim());
    }

    function paint() {
      var nodes = sug.querySelectorAll('li[data-w]');
      for (var i = 0; i < nodes.length; i++) {
        var on = i === active;
        nodes[i].classList.toggle('on', on);
        nodes[i].setAttribute('aria-selected', on ? 'true' : 'false');
        if (on) input.setAttribute('aria-activedescendant', nodes[i].id);
      }
      if (active < 0) input.removeAttribute('aria-activedescendant');
    }

    function render(list) {
      list = list || [];
      sugItems = list.slice(); // 记住原文对应的联想词，译文只是插到首项
      var hasTr = langSearch && currentCat !== 'dict' && !!lastTranslation;
      var rows = [];
      if (hasTr) rows.push(lastTranslation);
      for (var i = 0; i < list.length; i++) rows.push(list[i]);
      if (!rows.length) { closeSug(); return; }

      sug.innerHTML = '';
      for (var j = 0; j < rows.length; j++) {
        var isTr = hasTr && j === 0;
        var li = document.createElement('li');
        li.id = 'sug-option-' + j;
        li.setAttribute('role', 'option');
        li.setAttribute('aria-selected', 'false');
        if (isTr) {
          li.className = 'tr-sug' + (lastTranslationState === 'done' ? '' : ' ' + lastTranslationState);
          if (lastTranslationState === 'done') {
            var badge = document.createElement('span');
            badge.className = 'tr-badge';
            badge.textContent = lastDirBadge || '译文';
            li.appendChild(badge);
          }
          var txt = document.createElement('span');
          txt.className = 'tr-sug-text';
          txt.textContent = lastTranslation;
          li.appendChild(txt);
        } else {
          li.textContent = rows[j];
        }
        // 翻译中/失败的首项不可点；完成后的译文项点击才上屏
        li.setAttribute('aria-disabled', (!isTr || lastTranslationState === 'done') ? 'false' : 'true');
        if (!isTr || lastTranslationState === 'done') {
          li.setAttribute('data-w', rows[j]);
          li.addEventListener('mousedown', function (e) {
            // 拖动长译文的滚动条不应被当成“点击译文上屏”
            var t = e.target;
            if (t && t.classList && t.classList.contains('tr-sug-text') &&
                t.scrollHeight > t.clientHeight &&
                typeof e.offsetX === 'number' && e.offsetX >= t.clientWidth) return;
            e.preventDefault();
            var word = this.getAttribute('data-w');
            if (this.classList.contains('tr-sug')) pickTranslation();
            else if (langSearch && currentCat !== 'dict') pickSuggestion(word);
            else searchWord(word);
          });
        }
        sug.appendChild(li);
        if (isTr) {
          // 译文下方紧跟来源提示，风格与底部 Bing 联想提示一致
          var trTag = document.createElement('li');
          trTag.className = 'tr-tag';
          trTag.setAttribute('role', 'presentation');
          trTag.innerHTML = '<i class="it-logo">译</i>'
            + '<span class="src">由 <b class="it-brand">Index-<span>Translate</span></b> 提供翻译支持</span>';
          sug.appendChild(trTag);
        }
      }
      // 没有联想词就不署来源：这行说的是「谁提供联想」，一条都没有时它没有出处可言
      if (list.length) {
        var tag = document.createElement('li');
        tag.className = 'tag';
        tag.setAttribute('role', 'presentation');
        // 这行标的是「联想」的来源：只有与搜索引擎同源时才连搜索一起写，
        // 分离配置下写「联想与搜索」会把搜索的出处标错。
        var sugEng = eng('suggest');
        var sameOrigin = extCfg.suggest === extCfg.engine;
        var srcWord = sameOrigin ? '联想与搜索' : '联想';
        tag.innerHTML = '<img src="' + (sugEng.logo || BING_TAG_LOGO) + '"'
          + (sugEng.darkLogo ? ' class="is-dark-mark"' : '') + ' alt="">'
          + '<span class="src">由 <b style="color:' + sugEng.brand + '">' + sugEng.name + '</b> 提供' + srcWord + '支持</span>';
        sug.appendChild(tag);
      }
      sug.hidden = false;
      input.setAttribute('aria-expanded', 'true');
      // 联想展开时让位给下拉列表；译文首项也算一行
      updateShortcutsVisibility();
      active = -1;
      items = rows;
      fitRows();
      paint();
    }

    // MV3 扩展页用 fetch（host_permissions 授权后不受 CORS 限制）
    function fetchSug(word) {
      var mySeq = ++seq;
      var ctrl = typeof AbortController === 'function' ? new AbortController() : null;
      var to = setTimeout(function () { if (ctrl) ctrl.abort(); }, 2600);
      var engine = eng('suggest');
      if (!engine.suggest) engine = ENGINES.bing;   // 该服务没配联想能力时兜底 Bing
      var req = engine.suggest.build(word);
      var opts = ctrl ? { signal: ctrl.signal } : {};
      if (req.method) opts.method = req.method;
      if (req.headers) opts.headers = req.headers;
      if (req.body) opts.body = req.body;
      fetch(req.url, opts).then(function (r) {
        if (req.charset === 'gbk') {
          return r.arrayBuffer().then(function (buf) {
            var txt = new TextDecoder('gbk').decode(buf);
            // JSONP 形如 cb([...], -1)：末尾还带一个数值参数，
            // 按括号剥会把 "-1" 一起留下，导致 JSON.parse 报 "Unexpected non-whitespace"。
            // 只取第一个数组。
            var a = txt.indexOf('['), b = txt.lastIndexOf(']');
            return JSON.parse(a >= 0 && b > a ? txt.slice(a, b + 1) : txt);
          });
        }
        return r.json();
      }).then(function (data) {
        clearTimeout(to);
        if (mySeq !== seq) return;
        render(engine.suggest.parse(data));
      }).catch(function () {
        clearTimeout(to);
        if (mySeq !== seq) return;
        // 接口不可达时静默降级，不打断输入
        closeSug();
      });
    }

    // 底部留白：至少 24px；大屏按视口高度取 5%，不随宽度膨胀
    function bottomGap() {
      return Math.max(24, Math.round(window.innerHeight * 0.05));
    }

    // 按视口剩余空间裁剪条数。译文首项（可能 3 行）与其来源提示都必须计入，
    // 并且给下拉本身设高度上限，空间不足时内部滚动，绝不贴边或被窗口裁掉。
    function fitRows() {
      var rows = sug.querySelectorAll('li[data-w]');
      if (!rows.length) return;
      var tag = sug.querySelector('li.tag');
      var trTag = sug.querySelector('li.tr-tag');
      var trRow = sug.querySelector('li.tr-sug');
      var normalRow = null;
      for (var n = 0; n < rows.length; n++) {
        if (!rows[n].classList.contains('tr-sug')) { normalRow = rows[n]; break; }
      }
      // 容器内边距/边框、来源行的上下外边距都从实际样式读取：
      // 各主题换 --ui-sug-* 令牌时这里自动跟随，不写死数字
      var cs = getComputedStyle(sug);
      var pad = (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0) +
                (parseFloat(cs.borderTopWidth) || 0) + (parseFloat(cs.borderBottomWidth) || 0);
      function outerH(el) {
        if (!el) return 0;
        var st = getComputedStyle(el);
        return el.offsetHeight + (parseFloat(st.marginTop) || 0) + (parseFloat(st.marginBottom) || 0);
      }
      var tagH = outerH(tag);
      var trTagH = outerH(trTag);
      var trH = trRow ? trRow.offsetHeight : 0;
      var itemH = (normalRow ? normalRow.offsetHeight : rows[0].offsetHeight) || 34;

      var boxBottom = document.querySelector('.box').getBoundingClientRect().bottom;
      var available = window.innerHeight - boxBottom - 8 - bottomGap();
      var cap = Math.min(available, Math.round(window.innerHeight * 0.6), 420);
      sug.style.maxHeight = Math.max(96, cap) + 'px';

      var room = cap - pad - tagH - trTagH - trH;
      var canShow = Math.floor(room / itemH);
      var keep = Math.max(MIN_ROWS, canShow);

      for (var i = keep; i < rows.length; i++) {
        sug.removeChild(rows[i]);
      }
      items = [];
      var left = sug.querySelectorAll('li[data-w]');
      for (var j = 0; j < left.length; j++) {
        items.push(left[j].getAttribute('data-w'));
      }
      if (active >= items.length) active = items.length - 1;
    }

    // 统一的联想触发入口：输入、重新聚焦、语音转写都走这里
    function requestSug() {
      clearTimeout(timer);
      timer = null;
      var word = input.value.trim();
      if (!word) { closeSug(); return; }
      // 联想查询词永远是搜索框里的文字；上屏前是原文，上屏后自然变成译文
      timer = setTimeout(function () { fetchSug(word); }, 150);
    }

    // 多语言搜索开启时修改文本，旧的译文立即失效，避免残留结果误导用户
    input.addEventListener('input', function () {
      if (langSearch) hideTranslateResult();
      // 源语言变了：按钮组排除新的源语言，必要时自动回退目标语言
      reconcileTarget();
      updateLangButtons();
    });
    input.addEventListener('input', requestSug);

    // 焦点移开后再点回来，内容没变也应重新拉一次联想
    input.addEventListener('focus', requestSug);

    input.addEventListener('keydown', function (e) {
      if (sug.hidden) {
        if (e.key === 'Escape') { input.value = ''; }
        return;
      }
      var nodes = sug.querySelectorAll('li[data-w]');
      if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && !nodes.length) {
        e.preventDefault();
        return;
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        active = (active + 1) % nodes.length;
        paint();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        active = (active - 1 + nodes.length) % nodes.length;
        paint();
      } else if (e.key === 'Enter') {
        if (active >= 0 && nodes[active]) {
          e.preventDefault();
          var word = nodes[active].getAttribute('data-w');
          if (nodes[active].classList.contains('tr-sug')) pickTranslation();
          else if (langSearch && currentCat !== 'dict') pickSuggestion(word);
          else searchWord(word);
        }
      } else if (e.key === 'Escape') {
        e.preventDefault();
        closeSug();
      }
    });

    document.addEventListener('click', function (e) {
      if (!e.target.closest('.box')) closeSug();
    });

    // 窗口尺寸变化后从完整候选列表重建下拉：
    // 旧逻辑只裁不增，缩小窗口后放大会永久少几条
    window.addEventListener('resize', function () {
      if (!sug.hidden) render(sugItems);
    });

    // 回车与点击 Logo 走同一条提交路径，保证两者行为完全一致
    function submitSearch(e) {
      if (e) e.preventDefault();
      // 译文已出现时再次回车，确认搜索用户原本输入的词，不再刷新翻译
      if (langSearch && currentCat !== 'dict' && lastTranslationState === 'done' && lastTranslation) {
        confirmSearch();
        return;
      }
      go();
    }
    form.addEventListener('submit', submitSearch);

    // 空搜索框点 Logo 或放大镜：回当前引擎首页；有内容时等同于按 Enter
    function submitOrHome(e) {
      if (e) e.preventDefault();
      if (!input.value.trim()) {
        location.href = eng('engine').home || 'https://cn.bing.com/';
        return;
      }
      submitSearch();
    }
    if (heroLogo) heroLogo.addEventListener('click', submitOrHome);
    if (searchGo) searchGo.addEventListener('click', submitOrHome);

    // 地址栏快捷键 Ctrl+L / Ctrl+K 落到搜索框
    document.addEventListener('keydown', function (e) {
      if ((e.ctrlKey || e.metaKey) && (e.key === 'l' || e.key === 'k')) {
        e.preventDefault();
        input.focus();
        input.select();
      }
    });

    // ============ 语音搜索（整段上传） ============
    // 录音全在本地完成，停止后把整段 WAV 发给用户自配的语音服务。
    // 供应商与端点见 voice.js（DeepSeek / OpenAI，可扩充）；这里只管采集、静音判定与 UI 状态。
    (function () {
      var micBtn = document.getElementById('mic');
      var statusBox = document.getElementById('voice-status');
      var stateEl = document.getElementById('voice-state');
      var permBtn = document.getElementById('perm-open');
      var voiceOriginal = '';   // 开始前搜索框里已有的文字，失败时恢复
      var micPerm = null;
      var micPermState = null;
      var permAction = 'settings';

      var SILENCE_MS = 1200;    // 检测到人声后，静音多久自动结束
      var MAX_MS = 15000;       // 单次最长录音
      var MAX_BYTES = 8 * 1024 * 1024;  // 与 voice.js 里最紧的上限对齐，超出即停
      var sess = null;          // 当前会话
      var starting = false;     // getUserMedia 尚未返回，防止重复启动

      var voiceCfg = { provider: 'deepseek', key: '', enabled: true };
      var keyTable = {};        // 密钥表：providerKeys[服务商][功能]
      var VOICE = window.OverseasVoice;
      var KEYS = window.OverseasKeys;

      /* ---------- 可用性与标题 ---------- */
      function voiceReady() {
        if (voiceCfg.enabled === false) return false;   // 功能开关关闭：不显示语音
        return !!(VOICE && VOICE.ready(voiceCfg.provider, voiceCfg));
      }
      /* 右侧只有一个动作位：能语音时是麦克风，否则是搜索 */
      function syncMic() {
        var ok = voiceReady();
        micBtn.hidden = !ok;
        if (searchGo) searchGo.hidden = ok;
        if (!ok) { micBtn.title = '语音搜索（需先在设置中配置语音服务）'; return; }
        micBtn.title = micTitle();
      }
      function micTitle() {
        if (micPermState === 'denied') return '语音搜索（麦克风权限已阻止，点击查看解决方法）';
        if (micPermState === 'prompt') return '语音搜索（点击后在浏览器弹窗中允许麦克风）';
        var p = VOICE && VOICE.providers[voiceCfg.provider];
        var who = p ? (VOICE.displayLabel ? VOICE.displayLabel(voiceCfg.provider) : p.label) : '';
        return p ? '语音搜索（由 ' + who + ' 识别）' : '语音搜索';
      }

      function applyKeyTable(table) {
        keyTable = table || {};
        // 只取 voice 格：语音不从模型或抓取借 Key
        voiceCfg.key = KEYS ? KEYS.get(keyTable, 'voice', voiceCfg.provider) : '';
      }

      function applyVoiceSnapshot(r) {
        var vc = (r && r.voiceConfig) || {};
        // 语音输入只读自己的开关；供应商引用 AI 板块的 ASR 服务配置（asrConfig）
        voiceCfg.provider = window.OverseasServices
          ? window.OverseasServices.asrOf(r || {})
          : (((r && r.asrConfig) && r.asrConfig.provider) || 'deepseek');
        voiceCfg.enabled = vc.enabled !== false;
        applyKeyTable(r && r.providerKeys);
        applyCustom(r && r.voiceCustom);
        syncMic();
      }

      function loadVoiceCfg() {
        try {
          chrome.storage.local.get(['asrConfig', 'voiceConfig', 'providerKeys', 'voiceCustom'], function (r) {
            applyVoiceSnapshot(r || {});
          });
        } catch (e) { syncMic(); }
      }
      /* 导入的供应商不随包分发，存在 voiceCustom 里；每次载入都重建，避免残留已删除的项 */
      function applyCustom(list) {
        if (!VOICE) return;
        VOICE.resetCustom();
        if (Array.isArray(list) && list.length) VOICE.register(list);
      }

      try {
        chrome.storage.onChanged.addListener(function (ch) {
          if (ch.voiceConfig || ch.asrConfig || ch.providerKeys || ch.voiceCustom) loadVoiceCfg();
        });
      } catch (e) {}

      /* ---------- 状态提示 ---------- */
      // 正常收音：胶囊只显示波形，状态文字仅保留给无障碍树
      function setStatus(state) {
        stateEl.textContent = state;
        statusBox.classList.remove('msg', 'perm', 'ask');
        statusBox.classList.toggle('listening', state === '正在聆听…');
        statusBox.hidden = false;
      }
      // 出错/需要用户处理：把波形换成文字提示
      function showMessage(text) {
        stateEl.textContent = text;
        statusBox.classList.add('msg');
        statusBox.classList.remove('listening');
        statusBox.hidden = false;
        sug.hidden = true;
      }
      function resetUI() {
        statusBox.hidden = true;
        statusBox.classList.remove('msg', 'perm', 'ask', 'listening');
        micBtn.classList.remove('recording');
      }

      /* ---------- 麦克风权限 ---------- */
      function queryMicPerm() {
        if (!navigator.permissions || !navigator.permissions.query) return Promise.resolve(null);
        return navigator.permissions.query({ name: 'microphone' }).then(function (p) {
          micPerm = p;
          micPermState = p.state;
          p.onchange = function () { micPermState = p.state; syncMic(); };
          syncMic();
          return p.state;
        }).catch(function () { return null; });
      }
      function showPermissionDenied() {
        micBtn.classList.remove('recording');
        permAction = 'settings';
        permBtn.textContent = '打开设置';
        showMessage('麦克风权限已被浏览器阻止');
        statusBox.classList.add('perm');
        setTimeout(function () { if (!sess) resetUI(); }, 6000);
      }
      function showNeedPrompt() {
        micBtn.classList.remove('recording');
        permAction = 'page';
        permBtn.textContent = '重新请求';
        showMessage('浏览器未弹出麦克风授权框');
        statusBox.classList.add('perm', 'ask');
        setTimeout(function () { if (!sess) resetUI(); }, 6000);
      }
      function openPerm() {
        if (permAction === 'page') {
          try {
            if (window.chrome && chrome.tabs && chrome.runtime) {
              chrome.tabs.create({ url: chrome.runtime.getURL('permission.html') });
              return;
            }
          } catch (e) {}
          return;
        }
        // 已拒绝：Chrome 不会再弹框，直接打开麦克风设置页
        var url = 'chrome://settings/content/microphone';
        try {
          if (window.chrome && chrome.tabs && chrome.tabs.create) {
            chrome.tabs.create({ url: url });
            return;
          }
        } catch (e) {}
        try { window.open(url, '_blank'); } catch (e) {}
      }
      permBtn.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        openPerm();
      });

      /* ---------- 采集 ---------- */
      function stopAudio(s) {
        try {
          if (s.proc) s.proc.disconnect();
          if (s.src) s.src.disconnect();
          if (s.gain) s.gain.disconnect();
        } catch (e) {}
        try { if (s.stream) s.stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {}
        try {
          if (s.ctx) {
            var ctx = s.ctx;
            s.ctx = null;
            var closing = ctx.close();
            if (closing && closing.catch) closing.catch(function () {});
          }
        } catch (e) {}
        clearInterval(s.silenceCheck);
        clearTimeout(s.maxTimer);
      }

      function stopRecording() {
        var s = sess;
        if (!s || s.done || s.stopped) return;
        s.stopped = true;
        var rate = s.rate || 16000;
        stopAudio(s);
        micBtn.classList.remove('recording');

        if (s.sock) {
          // 流式：先发结束帧，再等服务端最终结果；超时按输入框里的中间结果收尾
          setStatus('正在识别…');
          s.sock.finish();
          s.resultTimer = setTimeout(function () {
            if (!s.done) finish(String(input.value || '').trim() || null);
          }, 4000);
          return;
        }

        if (!s.chunks.length) { finish(null); return; }
        setStatus('正在识别…');

        VOICE.transcribe(voiceCfg.provider, voiceCfg, s.chunks, rate, function (err, text) {
          if (s.done) return;
          if (err) { fail(err.message || '识别失败'); return; }
          var clean = String(text || '').replace(/[。？！，、,.?!]+$/, '').trim();
          finish(clean || null);
        });
      }

      function finish(text) {
        var s = sess;
        if (!s || s.done) return;
        s.done = true;
        clearTimeout(s.resultTimer);
        if (s.sock) { try { s.sock.close(); } catch (e) {} }
        stopAudio(s);
        micBtn.classList.remove('recording');

        if (text) {
          input.value = text;
          setStatus('识别完成');
          requestSug();
          setTimeout(function () {
            if (sess === s) { sess = null; resetUI(); }
            // 不自动确认搜索：结果留在输入框，焦点交还用户，回车或点搜索再走 go()
            input.focus();
            try { input.setSelectionRange(input.value.length, input.value.length); } catch (e) {}
          }, 550);
        } else {
          sess = null;
          input.value = voiceOriginal;
          showMessage('没有听清，请再说一次');
          setTimeout(function () { if (!sess) resetUI(); }, 1800);
        }
      }

      function fail(msg) {
        var s = sess;
        if (s) {
          s.done = true;
          clearTimeout(s.resultTimer);
          if (s.sock) { try { s.sock.close(); } catch (e) {} }
          stopAudio(s);
        }
        sess = null;
        starting = false;
        micBtn.classList.remove('recording');
        input.value = voiceOriginal;
        showMessage(msg);
        setTimeout(function () { if (!sess) resetUI(); }, 2600);
      }

      function startVoice() {
        if (sess || starting) return;
        if (!voiceReady()) { showMessage('未配置语音供应商'); setTimeout(resetUI, 2400); return; }
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          fail('当前环境不支持麦克风');
          return;
        }
        starting = true;
        queryMicPerm(); // 后台刷新权限状态，不阻塞用户激活
        voiceOriginal = input.value;
        input.value = ''; // 转写结果写入时先清空旧内容
        closeSug();
        micBtn.classList.add('recording');

        navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 }
        }).then(function (stream) {
          starting = false;
          var s = {
            stream: stream, ctx: null, src: null, proc: null, gain: null,
            chunks: [], bytes: 0, rate: 16000, lastVoice: 0, hasVoice: false,
            done: false, stopped: false, silenceCheck: null, maxTimer: null,
            sock: null, resultTimer: null
          };
          sess = s;

          var streaming = VOICE.isStreaming(voiceCfg.provider);
          if (streaming) {
            s.sock = VOICE.stream(voiceCfg.provider, voiceCfg, {
              onOpen: function () { if (!s.done && !s.stopped) setStatus('正在聆听…'); },
              onText: function (t) {
                // 中间结果：录音中实时写入；已停止则不覆盖，等最终结果
                if (s.done || s.stopped) return;
                input.value = t;
                requestSug();
              },
              onDone: function (t) {
                if (s.done) return;
                clearTimeout(s.resultTimer);
                finish(String(t || '').replace(/[。？！，、,.?!]+$/, '').trim() || null);
              },
              onError: function (e) {
                if (!s.done) fail((e && e.message) || '语音服务连接失败');
              }
            });
            if (!s.sock) { stopAudio(s); sess = null; starting = false; return; }
            setStatus('正在连接语音服务…');
          } else {
            setStatus('正在聆听…');
          }

          var AC = window.AudioContext || window.webkitAudioContext;
          var ctx = new AC({ sampleRate: 16000 });
          s.ctx = ctx;
          s.rate = ctx.sampleRate || 16000;
          var src = ctx.createMediaStreamSource(stream);
          s.src = src;
          var proc = ctx.createScriptProcessor(4096, 1, 1);
          s.proc = proc;
          var gain = ctx.createGain();
          gain.gain.value = 0; // 静音输出，避免回放
          s.gain = gain;
          src.connect(proc);
          proc.connect(gain);
          gain.connect(ctx.destination);

          proc.onaudioprocess = function (e) {
            if (s.done || s.stopped) return;
            var ch = e.inputBuffer.getChannelData(0);
            // 音量用于静音检测
            var sum = 0;
            for (var i = 0; i < ch.length; i++) sum += ch[i] * ch[i];
            var rms = Math.sqrt(sum / ch.length);
            if (rms > 0.012) { s.lastVoice = Date.now(); s.hasVoice = true; }
            var pcm = VOICE.toPcm16(ch);
            if (s.sock) {
              s.sock.send(pcm);
            } else {
              s.chunks.push(pcm);
              s.bytes += pcm.length;
              if (s.bytes >= MAX_BYTES) stopRecording();
            }
          };

          // 静音自动结束
          s.silenceCheck = setInterval(function () {
            if (s.done || s.stopped) return;
            if (s.hasVoice && Date.now() - s.lastVoice > SILENCE_MS) stopRecording();
          }, 200);
          s.maxTimer = setTimeout(function () { if (!s.done && !s.stopped) stopRecording(); }, MAX_MS);
        }).catch(function (err) {
          starting = false;
          input.value = voiceOriginal;
          var name = err && err.name;
          if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
            queryMicPerm().then(function (state) {
              if (state === 'denied') showPermissionDenied();
              else showNeedPrompt();
            });
          }
          else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') fail('未检测到麦克风');
          else fail('无法访问麦克风');
        });
      }

      micBtn.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        if (sess) { stopRecording(); return; }
        if (starting) return;
        // 缓存显示已拒绝：先复查（用户可能已在设置里改过），仍拒绝则给指引
        if (micPerm && micPerm.state === 'denied') {
          queryMicPerm().then(function (state) {
            if (state === 'denied') showPermissionDenied();
            else startVoice();
          });
          return;
        }
        // prompt / granted / 未知：同步调用 getUserMedia，保留用户激活以触发浏览器授权框
        startVoice();
      });

      loadVoiceCfg();   // 未配置时麦克风按钮保持隐藏
      queryMicPerm();   // 打开新标签页即检查麦克风权限状态
    })();

    input.focus();

    // ============ 3.0.0 书签快捷方式 ============
    // 目录：Tab-Bookmark（优先复用，缺失时建在「其他书签」下，借助浏览器账号同步）
    // 私有标记：URL 末尾 #__tabbm__=v1.<base64url(JSON)>
    //   id  唯一令牌，保证每条书签 URL 不重复（规避浏览器重复收藏限制）
    //   o   排序值（升序）
    //   p   预留功能位（置顶/分组等扩展）
    //   h   原 URL 中的锚点，展示与跳转时还原
    //   i   用户自定义图标地址（随书签同步；留空则用浏览器 _favicon/ 缓存）
    (function () {
      var wrap = document.getElementById('shortcuts');
      var menu = document.getElementById('shortcut-menu');
      var modal = document.getElementById('sc-modal');
      var nameEl = document.getElementById('sc-name');
      var urlEl = document.getElementById('sc-url');
      var iconEl = document.getElementById('sc-icon');
      var orderEl = document.getElementById('sc-order');
      var tipEl = document.getElementById('sc-tip');
      var titleEl = document.getElementById('sc-title');
      var delBtn = document.getElementById('sc-delete');
      var avatarEl = document.getElementById('sc-avatar');
      var saveBtn = document.getElementById('sc-save');
      var cancelBtn = document.getElementById('sc-cancel');

      var FOLDER_TITLE = 'Tab-Bookmark';
      var started = false;     // 首次进入时才创建/读取书签目录
      var enabledCfg = false;  // 设置里开启快捷方式后，才建目录、读取并响应书签事件
      var MARK = '#__tabbm__=';
      var bm = (window.chrome && chrome.bookmarks) ? chrome.bookmarks : null;
      var folderId = null;
      var list = [];
      var busy = false;
      var editing = null;      // null = 新增；否则为当前条目
      var menuIndex = -1;
      var dragIndex = -1;      // 拖动排序：当前被拖动的条目下标

      if (!bm || !wrap) { if (wrap) wrap.hidden = true; return; }

      // ---------- base64url 编解码 ----------
      function b64urlEncode(str) {
        var bytes = new TextEncoder().encode(str);
        var bin = '';
        for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
        return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
      }
      function b64urlDecode(s) {
        var t = s.replace(/-/g, '+').replace(/_/g, '/');
        while (t.length % 4) t += '=';
        var bin = atob(t);
        var bytes = new Uint8Array(bin.length);
        for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        return new TextDecoder().decode(bytes);
      }
      function randId() {
        var s = '';
        for (var i = 0; i < 8; i++) s += Math.floor(Math.random() * 256).toString(16).padStart(2, '0');
        return s;
      }

      // ---------- 私有标记 ----------
      function makeMarkedUrl(real, meta) {
        var i = real.indexOf('#');
        var base = i >= 0 ? real.slice(0, i) : real;
        var frag = i >= 0 ? real.slice(i + 1) : '';
        var payload = { id: meta.id, o: meta.o, p: meta.p || 0 };
        if (frag) payload.h = frag;
        if (meta.icon) payload.i = meta.icon;
        return base + MARK + 'v1.' + b64urlEncode(JSON.stringify(payload));
      }
      function parseMarkedUrl(url) {
        if (typeof url !== 'string') return null;
        var i = url.indexOf(MARK);
        if (i < 0) return null;
        var base = url.slice(0, i);
        var raw = url.slice(i + MARK.length);
        var m = /^v1\.([A-Za-z0-9_-]+)$/.exec(raw);
        if (!m) return null;
        try {
          var obj = JSON.parse(b64urlDecode(m[1]));
          if (!obj || typeof obj.id !== 'string' || !obj.id || typeof obj.o !== 'number') return null;
          // 书签目录可能来自同步、导入或其他扩展：读取侧同样只接受 http(s)，
          // 不能依赖 CSP 兜底拦截 javascript: 等协议
          var real = /^https?:\/\//i.test(base) ? base + (obj.h ? '#' + obj.h : '') : '';
          if (!real) return null;
          var icon = typeof obj.i === 'string' ? obj.i : '';
          if (icon && !/^https?:\/\//i.test(icon)) icon = '';
          return { mid: obj.id, o: obj.o, p: obj.p || 0, icon: icon, real: real };
        } catch (e) { return null; }
      }
      function normalizeUrl(raw) {
        raw = (raw || '').trim();
        if (!raw) return null;
        if (!/^[a-z][a-z0-9+.-]*:/i.test(raw)) raw = 'https://' + raw;
        try {
          var u = new URL(raw);
          if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
          return u.href;
        } catch (e) { return null; }
      }
      function normalizeIconUrl(raw) {
        raw = (raw || '').trim();
        if (!raw) return '';
        if (!/^[a-z][a-z0-9+.-]*:/i.test(raw)) raw = 'https://' + raw;
        try {
          var u = new URL(raw);
          if (u.protocol !== 'http:' && u.protocol !== 'https:') return '';
          return u.href;
        } catch (e) { return ''; }
      }
      // 自动图标：只读浏览器自身的 favicon 缓存，打开新标签页时不向站点发图标请求。
      // Chrome 在用户访问网页后会把图标存入缓存，_favicon/ 取到的就是
      // 书签栏/历史页显示的同一套图标，不依赖任何第三方 favicon 服务。
      function autoIconUrls(real) {
        var out = [];
        if (chrome.runtime && chrome.runtime.getURL) {
          try {
            var u = new URL(chrome.runtime.getURL('/_favicon/'));
            u.searchParams.set('pageUrl', real);
            u.searchParams.set('size', '64');
            out.push(u.toString());
          } catch (e) {}
        }
        return out;
      }

      // ---------- 书签目录 ----------
      function findFolder(tree) {
        var found = null;
        function walk(nodes) {
          for (var i = 0; i < nodes.length; i++) {
            var n = nodes[i];
            if (n.title === FOLDER_TITLE && !n.url) {
              // 优先采用「其他书签」下的目录
              if (!found || n.parentId === '1') found = n;
            }
            if (n.children) walk(n.children);
          }
        }
        walk(tree || []);
        return found;
      }
      function ensureFolder(cb) {
        bm.getTree(function (tree) {
          var hit = findFolder(tree);
          if (hit) { folderId = hit.id; cb(true); return; }
          var roots = (tree && tree[0] && tree[0].children) || [];
          // Chrome 的固定 ID：1 = 书签栏，2 =「其他书签」。目录建在「其他书签」下，
          // 避免占用书签栏；按标题找不到时再按 ID 2 找，都没有才退到第一个根节点。
          var parent = null;
          for (var i = 0; i < roots.length; i++) {
            if (roots[i].title === '其他书签' || roots[i].title === 'Other bookmarks') { parent = roots[i].id; break; }
          }
          if (!parent) {
            for (var j = 0; j < roots.length; j++) {
              if (roots[j].id === '2') { parent = roots[j].id; break; }
            }
          }
          if (!parent && roots.length) parent = roots[0].id;
          busy = true; // 防止创建目录自身的 onCreated 事件触发重复创建
          bm.create({ parentId: parent, title: FOLDER_TITLE }, function (node) {
            folderId = node && node.id ? node.id : null;
            busy = false;
            cb(!!folderId);
          });
        });
      }

      // ---------- 读取与渲染 ----------
      function reload() {
        if (!enabledCfg) return; // 关闭状态下不创建目录，也不渲染
        if (!folderId) { ensureFolder(function (ok) { if (ok) reload(); }); return; }
        bm.getChildren(folderId, function (nodes) {
          list = [];
          (nodes || []).forEach(function (n) {
            if (!n.url) return;
            var meta = parseMarkedUrl(n.url);
            if (!meta) return;                 // 只展示带合法私有标记的条目
            list.push({
              bmId: n.id, title: n.title || '未命名',
              real: meta.real, marked: n.url, mid: meta.mid, o: meta.o, p: meta.p,
              icon: meta.icon
            });
          });
          list.sort(function (a, b) {
            return a.o - b.o || (a.bmId < b.bmId ? -1 : a.bmId > b.bmId ? 1 : 0);
          });
          paintShortcuts();
        });
      }
      function colorFor(id) {
        var h = 0;
        for (var i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) % 360;
        return 'hsl(' + h + ' 38% 58%)';
      }
      function initial(title, url) {
        var s = (title || '').trim();
        if (!s) {
          try { s = new URL(url).hostname.replace(/^www\./, ''); } catch (e) { s = '?'; }
        }
        return s.charAt(0).toUpperCase();
      }
      // 拖动排序：按新的条目顺序重新分配「排序值序列」，保留原有数值与间距。
      // 例如 100/150/200 三条拖动后仍是 100/150/200，只是归属的条目变了。
      function reorder(from, to) {
        if (from === to || from < 0 || to < 0 || from >= list.length || to >= list.length) return;
        var values = list.map(function (x) { return x.o; });
        var moved = list.splice(from, 1)[0];
        list.splice(to, 0, moved);
        list.forEach(function (x, i) { x.o = values[i]; });
        persistOrders(list, reload);
      }
      // 自适应布局：列数看宽度（2–8），行数看搜索框下方剩余高度（1–2）。
      // 磁贴保持原有尺寸范围，不因为屏幕比例不同被压扁或撑出屏幕。
      function shortcutLayout() {
        var gap = parseFloat(getComputedStyle(wrap).getPropertyValue('--sc-gap')) || 8;
        var contentW = Math.min(790, window.innerWidth * 0.94) - 8; // 去掉左右内边距
        var cols = Math.floor((contentW + gap) / (74 + gap));
        cols = Math.max(2, Math.min(8, cols));

        var vmin = Math.min(window.innerWidth, window.innerHeight);
        var tileH = Math.max(74, Math.min(100, vmin * 0.125));
        var box = document.querySelector('.box');
        var gapTop = Math.max(24, Math.min(39, vmin * 0.045));
        var top = box ? box.getBoundingClientRect().bottom + gapTop : 0;
        var available = Math.max(tileH, window.innerHeight - top - 24);
        // 名称占两行时磁贴会比 tileH 略高，按 +10 估算一行；最多只露出两行，其余滚动
        var rowH = tileH + 10;
        var rows = available >= rowH * 2 + gap ? 2 : 1;
        var cap = Math.min(available, rows * rowH + (rows - 1) * gap + 8);

        return { cols: cols, rows: rows, cap: cap };
      }

      function paintShortcuts() {
        wrap.innerHTML = '';
        // 按当前列数×行数取前 N 个；多出的仍保留在书签目录中
        var layout = shortcutLayout();
        wrap.style.setProperty('--sc-cols', layout.cols);
        wrap.style.maxHeight = layout.cap + 'px';
        // 全部渲染：超过两行的部分在区域内滚动，不隐藏、不撑高页面
        list.forEach(function (item, idx) {
          // 用 div 而非 a：内部有 kebab 按钮，a 内嵌交互元素不符合 HTML 规范
          var a = document.createElement('div');
          a.className = 'shortcut';
          a.setAttribute('role', 'link');
          a.tabIndex = 0;
          a.title = item.real;
          // 一律用去掉私有标记的干净地址：标记只为存元数据，不该出现在地址栏，
          // 也不该被用户复制分享出去。代价是书签管理器里这一条的图标可能取不到
          // （Chrome 的 favicon 只认访问过的 URL），磁贴自身仍按 item.icon 显示。
          var nav = item.real;
          a.addEventListener('click', function () { location.href = nav; });
          a.addEventListener('keydown', function (e) {
            if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); location.href = nav; }
          });
          // 拖动排序：整块磁贴可拖拽，松手落到目标磁贴的位置
          a.draggable = true;
          a.addEventListener('dragstart', function (e) {
            dragIndex = idx;
            a.classList.add('dragging');
            if (e.dataTransfer) {
              e.dataTransfer.effectAllowed = 'move';
              try { e.dataTransfer.setData('text/plain', String(idx)); } catch (err) { /* 某些环境禁止写 dataTransfer */ }
            }
          });
          a.addEventListener('dragover', function (e) {
            e.preventDefault(); // 允许 drop
            if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
            a.classList.add('dragover');
          });
          a.addEventListener('dragleave', function () { a.classList.remove('dragover'); });
          a.addEventListener('drop', function (e) {
            e.preventDefault();
            e.stopPropagation();
            a.classList.remove('dragover');
            if (dragIndex >= 0) reorder(dragIndex, idx);
            dragIndex = -1;
          });
          a.addEventListener('dragend', function () {
            a.classList.remove('dragging');
            dragIndex = -1;
          });
          var av = document.createElement('div');
          av.className = 'avatar';
          // 图标优先级：用户自定义地址 -> 浏览器 _favicon/ 缓存 -> 首字母彩色头像
          function fallbackToLetter() {
            av.classList.remove('has-img'); // 回退字母头像才恢复彩色圆底
            av.innerHTML = '';
            av.textContent = initial(item.title, item.real);
            av.style.background = colorFor(item.mid);
            av.style.color = '#fff';
          }
          var candidates = item.icon ? [item.icon] : autoIconUrls(item.real);
          if (candidates.length) {
            var img = document.createElement('img');
            img.alt = '';
            var ci = 0;
            img.onerror = function () {
              ci++;
              if (ci < candidates.length) {
                img.src = candidates[ci];
              } else {
                img.onerror = null;
                fallbackToLetter();
              }
            };
            av.classList.add('has-img'); // 图片图标去掉强制背景板，透明图标原样透出
            img.src = candidates[0];
            av.appendChild(img);
          } else {
            fallbackToLetter();
          }
          var nm = document.createElement('div');
          nm.className = 'name';
          nm.textContent = item.title;
          var kb = document.createElement('button');
          kb.className = 'kebab';
          kb.type = 'button';
          kb.textContent = '⋮';
          kb.title = '管理此快捷方式';
          kb.draggable = false;
          kb.addEventListener('dragstart', function (e) { e.stopPropagation(); });
          kb.addEventListener('click', function (e) {
            e.preventDefault();
            e.stopPropagation();
            openMenu(idx, kb);
          });
          a.appendChild(av);
          a.appendChild(nm);
          a.appendChild(kb);
          wrap.appendChild(a);
        });
        // 添加磁贴始终保留在末尾；条目多时随内容一起滚动，不会被隐藏
        var add = document.createElement('div');
        add.className = 'shortcut add';
        add.setAttribute('role', 'button');
        add.tabIndex = 0;
        add.title = '添加快捷方式';
        var av2 = document.createElement('div');
        av2.className = 'avatar';
        var nm2 = document.createElement('div');
        nm2.className = 'name';
        nm2.textContent = '添加快捷方式';
        add.appendChild(av2);
        add.appendChild(nm2);
        function openAdd() { openEditor(null); }
        add.addEventListener('click', function (e) {
          e.preventDefault();
          openAdd();
        });
        add.addEventListener('keydown', function (e) {
          if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openAdd(); }
        });
        wrap.appendChild(add);
        // 内容不足两行时按真实高度收口；超过时维持两行上限并滚动
        var contentH = wrap.scrollHeight;
        if (contentH > 0) wrap.style.maxHeight = Math.min(layout.cap, contentH + 8) + 'px';
        // 联想展开或翻译结果显示时让位，收起后由统一函数恢复
        updateShortcutsVisibility();
      }

      // 窗口尺寸变化后按新的列宽/可用高度重排
      var shortcutResizeTimer = null;
      window.addEventListener('resize', function () {
        clearTimeout(shortcutResizeTimer);
        shortcutResizeTimer = setTimeout(function () {
          if (folderId) paintShortcuts();
        }, 150);
      });

      // ---------- 条目管理菜单 ----------
      function openMenu(idx, anchor) {
        menuIndex = idx;
        menu.innerHTML = '';
        [['编辑', 'edit'], ['上移', 'up'], ['下移', 'down'], ['删除', 'delete']].forEach(function (row) {
          var b = document.createElement('button');
          b.type = 'button';
          b.textContent = row[0];
          if (row[1] === 'delete') b.className = 'danger';
          // 首项没有上一项、末项没有下一项：置灰不可点，不让用户点了没反应
          if ((row[1] === 'up' && idx === 0) || (row[1] === 'down' && idx === list.length - 1)) {
            b.disabled = true;
          }
          b.addEventListener('click', function (e) {
            e.stopPropagation();
            menu.hidden = true;
            action(row[1]);
          });
          menu.appendChild(b);
        });
        menu.hidden = false;
        var r = anchor.getBoundingClientRect();
        menu.style.left = Math.max(8, Math.min(window.innerWidth - 120, r.left - 80)) + 'px';
        menu.style.top = (r.bottom + 4) + 'px';
      }
      function action(kind) {
        var item = list[menuIndex];
        if (!item) return;
        if (kind === 'edit') { openEditor(item); return; }
        if (kind === 'delete') { removeItem(item); return; }
        var j = kind === 'up' ? menuIndex - 1 : menuIndex + 1;
        if (j < 0 || j >= list.length) return;
        var other = list[j];
        var tmp = item.o;
        item.o = other.o;
        other.o = tmp;
        persistOrders([item, other], reload);
      }
      function removeItem(item, onFail, onDone) {
        bm.remove(item.bmId, function () {
          if (chrome.runtime.lastError) {
            if (onFail) onFail();
            return;
          }
          reload();
          if (onDone) onDone();
        });
      }
      function persistOrders(items, cb) {
        busy = true;
        var left = items.length;
        if (!left) { busy = false; cb(); return; }
        items.forEach(function (it) {
          var meta = { id: it.mid, o: it.o, p: it.p, icon: it.icon };
          bm.update(it.bmId, { url: makeMarkedUrl(it.real, meta) }, function () {
            if (--left === 0) { busy = false; cb(); }
          });
        });
      }

      // ---------- 添加/编辑弹窗 ----------
      // 头像预览：手动模式用填写的地址，自动模式按网址现取，都没有就显示名称首字
      // 带序号：输入很快时旧图片的 onerror 会晚到，不能让它清掉新预览
      var avatarSeq = 0;
      function paintAvatar() {
        if (!avatarEl) return;
        var mySeq = ++avatarSeq;
        avatarEl.innerHTML = '';
        var name = nameEl.value.trim();
        var manual = iconMode() === 'manual';
        var iconUrl = manual ? iconEl.value.trim() : '';
        var siteUrl = urlEl.value.trim();
        var candidates = iconUrl ? [iconUrl] : (siteUrl ? autoIconUrls(siteUrl) : []);
        function letter() {
          avatarEl.textContent = name ? initial(name, siteUrl) : '?';
        }
        if (!candidates.length) { letter(); return; }
        var img = document.createElement('img');
        img.alt = '';
        var i = 0;
        img.onerror = function () {
          if (mySeq !== avatarSeq) return;
          i++;
          if (i < candidates.length) img.src = candidates[i];
          else { img.onerror = null; avatarEl.innerHTML = ''; letter(); }
        };
        img.src = candidates[0];
        avatarEl.appendChild(img);
      }

      function openEditor(item) {
        editing = item;
        if (titleEl) titleEl.textContent = item ? '编辑快捷方式' : '添加快捷方式';
        delBtn.hidden = !item;
        nameEl.value = item ? item.title : '';
        urlEl.value = item ? item.real : '';
        iconEl.value = item ? (item.icon || '') : '';
        var max = 0;
        list.forEach(function (x) { if (x.o > max) max = x.o; });
        orderEl.value = item ? item.o : (max + 100);
        tipEl.textContent = '';
        if (pickerEl) pickerEl.hidden = true;
        // 有自定义图标就落到手动模式，否则自动
        setIconMode(item && item.icon ? 'manual' : 'auto');
        syncPicker();
        paintAvatar();
        modal.hidden = false;
        setTimeout(function () { (item ? nameEl : urlEl).focus(); }, 0);
      }
      var pickerEl = document.getElementById('sc-icon-picker');
      var iconNoteEl = document.getElementById('sc-icon-note');
      var segEl = document.getElementById('sc-seg');
      var segBtns = segEl ? segEl.querySelectorAll('.sc-seg-btn') : [];

      function iconMode() {
        var on = segEl && segEl.querySelector('.sc-seg-btn.is-on');
        return on ? on.getAttribute('data-mode') : 'auto';
      }
      function setIconMode(mode) {
        for (var i = 0; i < segBtns.length; i++) {
          var on = segBtns[i].getAttribute('data-mode') === mode;
          segBtns[i].classList.toggle('is-on', on);
          segBtns[i].setAttribute('aria-checked', on ? 'true' : 'false');
        }
      }
      function syncPicker() {
        var manual = iconMode() === 'manual';
        iconEl.hidden = !manual;
        if (iconNoteEl) {
          iconNoteEl.textContent = manual
            ? '填入图片地址后即时预览'
            : '按网址自动获取，填好网址后即时预览';
        }
        if (manual) setTimeout(function () { iconEl.focus(); }, 0);
      }
      if (avatarEl && pickerEl) {
        function togglePicker(e) {
          if (e) { e.preventDefault(); e.stopPropagation(); }
          pickerEl.hidden = !pickerEl.hidden;
          if (!pickerEl.hidden) { syncPicker(); paintAvatar(); }
        }
        avatarEl.addEventListener('click', togglePicker);
        avatarEl.addEventListener('keydown', function (e) {
          if (e.key === 'Enter' || e.key === ' ') togglePicker(e);
        });
      }
      for (var mi = 0; mi < segBtns.length; mi++) {
        segBtns[mi].addEventListener('click', function (e) {
          e.preventDefault();
          setIconMode(this.getAttribute('data-mode'));
          syncPicker();
          paintAvatar();
        });
      }

      var avatarTimer = null;
      function queueAvatar() {
        clearTimeout(avatarTimer);
        avatarTimer = setTimeout(paintAvatar, 180);
      }
      nameEl.addEventListener('input', queueAvatar);
      urlEl.addEventListener('input', queueAvatar);
      iconEl.addEventListener('input', queueAvatar);

      var saving = false;   // 书签写入进行中：防重入，也阻止关闭弹窗
      function closeEditor() {
        // 写入进行中不关闭：否则保存完成后会对已重置的表单继续操作
        if (saving) return;
        modal.hidden = true;
        editing = null;
      }
      function setSaving(on) {
        saving = on;
        saveBtn.disabled = on;
        saveBtn.textContent = on ? '保存中…' : '保存';
      }
      saveBtn.addEventListener('click', function () {
        // 书签写入是异步的：连点会在第一次返回前再建一条重复书签
        if (saving) return;
        var real = normalizeUrl(urlEl.value);
        if (!real) { tipEl.textContent = '请输入有效的 http(s) 网址'; return; }
        var title = nameEl.value.trim() || real.replace(/^https?:\/\//, '').split('/')[0];
        var o = parseInt(orderEl.value, 10);
        if (!isFinite(o)) { tipEl.textContent = '排序值需为数字'; return; }
        var icon = iconMode() === 'manual' ? normalizeIconUrl(iconEl.value) : '';
        var meta = {
          id: editing ? editing.mid : randId(),
          o: o, p: editing ? editing.p : 0, icon: icon
        };
        var url = makeMarkedUrl(real, meta);
        tipEl.textContent = '';
        function failed() {
          // 写入失败时保留弹窗与已填内容，由用户决定重试还是放弃
          setSaving(false);
          tipEl.textContent = '保存失败，请重试';
        }
        function done() {
          if (chrome.runtime.lastError) { failed(); return; }
          setSaving(false);
          closeEditor();
          reload();
        }
        setSaving(true);
        if (editing) {
          bm.update(editing.bmId, { title: title, url: url }, done);
        } else {
          bm.create({ parentId: folderId, title: title, url: url }, done);
        }
      });
      delBtn.addEventListener('click', function () {
        if (!editing || saving) return;
        var it = editing;
        setSaving(true);
        delBtn.disabled = true;
        removeItem(it, function () {
          // 删除失败：弹窗保持打开并提示，条目还在
          setSaving(false);
          delBtn.disabled = false;
          tipEl.textContent = '删除失败，请重试';
        }, function () {
          setSaving(false);
          closeEditor();
        });
      });
      cancelBtn.addEventListener('click', closeEditor);
      modal.addEventListener('click', function (e) { if (e.target === modal) closeEditor(); });
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && !modal.hidden) closeEditor();
      });

      // ---------- 事件 ----------
      document.addEventListener('click', function (e) {
        if (!menu.hidden && !menu.contains(e.target) && !e.target.closest('.kebab')) menu.hidden = true;
      });
      ['onCreated', 'onRemoved', 'onChanged', 'onMoved'].forEach(function (ev) {
        var h = bm[ev];
        if (h && h.addListener) h.addListener(function () { if (!busy) reload(); });
      });

      function startShortcuts() {
        if (started) return;
        started = true;
        ensureFolder(function (ok) { if (ok) reload(); });
      }

      // 默认关闭：未开启前不创建 Tab-Bookmark 目录，避免用户从未使用却被写入书签。
      // 首次开启时才 ensureFolder 创建目录并读取；关闭时只收起，不删除已有书签。
      try {
        chrome.storage.local.get([EXT_KEY], function (res) {
          void chrome.runtime.lastError;
          enabledCfg = !!(res && res[EXT_KEY] && res[EXT_KEY].showShortcuts);
          if (enabledCfg) startShortcuts();
        });
        chrome.storage.onChanged.addListener(function (ch, area) {
          if (area !== 'local' || !ch[EXT_KEY]) return;
          enabledCfg = !!(ch[EXT_KEY].newValue && ch[EXT_KEY].newValue.showShortcuts);
          if (!enabledCfg) {
            var m = document.getElementById('shortcut-menu');
            if (m) m.hidden = true;
          } else {
            startShortcuts();
          }
        });
      } catch (e) {
        // 读不到配置时按默认关闭处理，不创建目录
      }
    })();
  
/* ---------- 扩展搜索：读取引擎配置并应用 ---------- */
(function () {
  function applyCfg(c) {
    c = c || {};
    extCfg.engine = SEARCH_IDS.indexOf(c.newtabEngine) >= 0 ? c.newtabEngine : SEARCH_IDS[0];
    extCfg.suggest = SUGGEST_IDS.indexOf(c.newtabSuggest) >= 0 ? c.newtabSuggest : SUGGEST_IDS[0];
    if (!eng('suggest').suggest) extCfg.suggest = 'bing';   // AI抖音无联想接口，避免旧配置落到空实现
    extCfg.quickSwitchEnabled = c.quickSwitchEnabled !== false;
    extCfg.quickSwitch = Array.isArray(c.quickSwitch) ? c.quickSwitch.slice() : null;
    document.body.classList.toggle('hide-shortcuts', !c.showShortcuts);
    if (!c.showShortcuts) {
      var sm = document.getElementById('shortcut-menu');
      if (sm) sm.hidden = true;
    }
    applyEngine();
  }
  // 先记下 Bing 的原图标，之后任何切换都能复原
  var logoEl = document.getElementById('search-logo');
  if (logoEl && logoEl.src) BING_LOGO_SRC = logoEl.src;

  // 分类按钮由配置生成，不再在 HTML 里写一份。这里先按默认配置渲染一帧，
  // 避免等 chrome.storage 回调才出现（首屏空条），随后 applyCfg 会按实际配置再刷。
  applyEngine();


  try {
    chrome.storage.local.get([EXT_KEY], function (res) {
      void chrome.runtime.lastError;
      applyCfg(res && res[EXT_KEY]);
    });
    chrome.storage.onChanged.addListener(function (ch, area) {
      if (area !== 'local' || !ch[EXT_KEY]) return;
      applyCfg(ch[EXT_KEY].newValue);
    });
  } catch (e) {}
})();
