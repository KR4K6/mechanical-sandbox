# Настольная сборка Mechanical Sandbox

Для сборки нужны Swift, Xcode Command Line Tools, Node.js и npm. Для тестов ядра понадобится CMake. Готовый модуль WebAssembly уже входит в проект.

Из папки с этим файлом запусти

```sh
bash build.sh
```

Сценарий собирает интерфейс, значок и обе архитектуры, подписывает приложение локально и выводит путь к готовому пакету.

## Проверки

```sh
bash build.sh --test
cmake -S .. -B ../build -DCMAKE_BUILD_TYPE=Release
cmake --build ../build
ctest --test-dir ../build --output-on-failure
```

Тестовая версия использует отдельную временную библиотеку и записывает экспортированные файлы в папку проверки.

## Образ DMG

После обычной сборки выполни в той же папке

```sh
python3 -m venv ../.venv
../.venv/bin/python -m pip install dmgbuild==1.6.7
../.venv/bin/python disk.py
```
