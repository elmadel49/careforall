FROM node:18-alpine
WORKDIR /app

# Copy only package.json first
COPY package.json ./

# Install dependencies (works without package-lock.json)
RUN npm install --production --silent

# Copy rest of app
COPY . .

EXPOSE 4001
CMD ["node", "index.js"]
