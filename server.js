const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const path = require('path');
require('dotenv').config();

const app = express();
const server = http.createServer(app);
const io = socketIo(server);

// Configurações do servidor
const PORT = process.env.PORT || 3000;

// Servir arquivos estáticos
app.use(express.static(path.join(__dirname, 'public')));

// Rota principal
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Rota de saúde para Azure
app.get('/health', (req, res) => {
    res.status(200).json({ 
        status: 'OK', 
        message: 'Snake Game Server is running',
        timestamp: new Date().toISOString()
    });
});

// Lógica do jogo
const gameState = {
    players: new Map(),
    food: { x: 0, y: 0 },
    gridSize: 20
};

// Gerar comida em posição aleatória
function generateFood() {
    gameState.food = {
        x: Math.floor(Math.random() * gameState.gridSize),
        y: Math.floor(Math.random() * gameState.gridSize)
    };
}

// Inicializar comida
generateFood();

// Configuração do Socket.io
io.on('connection', (socket) => {
    console.log('Novo jogador conectado:', socket.id);

    // Inicializar jogador
    gameState.players.set(socket.id, {
        id: socket.id,
        snake: [{ x: 10, y: 10 }],
        direction: 'right',
        score: 0,
        color: `hsl(${Math.random() * 360}, 70%, 50%)`
    });

    // Enviar estado inicial do jogo
    socket.emit('gameInit', {
        playerId: socket.id,
        gridSize: gameState.gridSize,
        food: gameState.food
    });

    // Atualizar estado do jogo para todos os jogadores
    io.emit('gameState', Array.from(gameState.players.values()));

    // Receber comandos de movimento
    socket.on('move', (direction) => {
        const player = gameState.players.get(socket.id);
        if (player) {
            // Prevenir movimento inverso
            const oppositeDirections = {
                'up': 'down',
                'down': 'up',
                'left': 'right',
                'right': 'left'
            };
            
            if (direction !== oppositeDirections[player.direction]) {
                player.direction = direction;
            }
        }
    });

    // Atualização do jogo
    const gameLoop = setInterval(() => {
        const player = gameState.players.get(socket.id);
        if (!player) return;

        // Mover cobra
        const head = { ...player.snake[0] };
        
        switch (player.direction) {
            case 'up': head.y--; break;
            case 'down': head.y++; break;
            case 'left': head.x--; break;
            case 'right': head.x++; break;
        }

        // Verificar colisões com as bordas
        if (head.x < 0 || head.x >= gameState.gridSize || 
            head.y < 0 || head.y >= gameState.gridSize) {
            // Reset do jogador
            player.snake = [{ x: 10, y: 10 }];
            player.direction = 'right';
            player.score = 0;
            socket.emit('gameOver', 'Colisão com a borda!');
            return;
        }

        // Verificar colisão com próprio corpo
        for (let segment of player.snake) {
            if (head.x === segment.x && head.y === segment.y) {
                player.snake = [{ x: 10, y: 10 }];
                player.direction = 'right';
                player.score = 0;
                socket.emit('gameOver', 'Colisão com o próprio corpo!');
                return;
            }
        }

        // Adicionar nova cabeça
        player.snake.unshift(head);

        // Verificar se comeu a comida
        if (head.x === gameState.food.x && head.y === gameState.food.y) {
            player.score += 10;
            generateFood();
            socket.emit('foodEaten', { score: player.score, food: gameState.food });
        } else {
            // Remover cauda se não comeu
            player.snake.pop();
        }

        // Atualizar estado do jogo
        io.emit('gameState', Array.from(gameState.players.values()));
        io.emit('foodUpdate', gameState.food);

    }, 200); // Velocidade do jogo

    // Desconexão do jogador
    socket.on('disconnect', () => {
        console.log('Jogador desconectado:', socket.id);
        gameState.players.delete(socket.id);
        clearInterval(gameLoop);
        io.emit('playerLeft', socket.id);
    });
});

// Iniciar servidor
server.listen(PORT, () => {
    console.log(`🐍 Snake Game Server running on port ${PORT}`);
    console.log(`📍 Acesse: http://localhost:${PORT}`);
});

module.exports = app;