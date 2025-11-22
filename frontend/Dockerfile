# frontend/Dockerfile
FROM node:20-alpine

WORKDIR /app

# Instalar dependencias
COPY package*.json ./
RUN npm ci

# Copiar el resto del código
COPY . .

# Build de producción
RUN npm run build

# Next por defecto expone en 3000
ENV PORT=3000
EXPOSE 3000

# Comando de arranque (usa "next start")
CMD ["npm", "start"]
