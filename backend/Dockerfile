FROM node:18-alpine

WORKDIR /app 

# Docker sees everything in layers and if we copy the entire project, 
#         -it will have to re-install all dependencies every time we make a change to the code.
# To optimize this, we can copy only the package.json and package-lock.json files first, install the dependencies,
#         -and then copy the rest of the code. This way, Docker will cache the installed dependencies and only re-install them if the package files change.

COPY package*.json ./ 

RUN npm ci --only=production

COPY . .

EXPOSE 3000 

CMD ["node", "server.js"]
