FROM node:22-bookworm-slim

WORKDIR /app

# Install deps first for caching
COPY package*.json ./
RUN npm install

# Copy the rest
COPY . .

# Vite listens on 5173 by default
EXPOSE 5173

# "--host" makes Vite accessible from outside the container
CMD ["npm", "run", "dev", "--", "--host"]
