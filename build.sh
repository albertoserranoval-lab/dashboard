#!/bin/sh
# Empaqueta los módulos de js/ en un único script clásico (js/app.bundle.js).
# Así la aplicación funciona también abriendo index.html con doble clic (file://), sin servidor.
# Requiere esbuild:  npm i -g esbuild   (o  npx esbuild ...)
set -e
cd "$(dirname "$0")/.."
esbuild js/app.js --bundle --format=iife --target=es2020 --legal-comments=none --outfile=js/app.bundle.js
echo "js/app.bundle.js generado"
