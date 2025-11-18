class SnakeGame {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.socket = io();
        
        this.gridSize = 20;
        this.tileSize = this.canvas.width / this.gridSize;
        
        this.players = new Map();
        this.food = { x: 0, y: 0 };
        this.playerId = null;
        this.score = 0;
        
        this.setupEventListeners();
        this.setupSocketListeners();
    }

    setupEventListeners() {
        // Controles de teclado
        document.addEventListener('keydown', (e) => {
            switch(e.key) {
                case 'ArrowUp': this.sendMove('up'); break;
                case 'ArrowDown': this.sendMove('down'); break;
                case 'ArrowLeft': this.sendMove('left'); break;
                case 'ArrowRight': this.sendMove('right'); break;
            }
        });

        // Controles de botão
        document.getElementById('upBtn').addEventListener('click', () => this.sendMove('up'));
        document.getElementById('downBtn').addEventListener('click', () => this.sendMove('down'));
        document.getElementById('leftBtn').addEventListener('click', () => this.sendMove('left'));
        document.getElementById('rightBtn').addEventListener('click', () => this.sendMove('right'));

        // Toque para mobile
        this.setupTouchControls();
    }

    setupTouchControls() {
        let touchStartX = 0;
        let touchStartY = 0;

        this.canvas.addEventListener('touchstart', (e) => {
            touchStartX = e.touches[0].clientX;
            touchStartY = e.touches[0].clientY;
            e.preventDefault();
        });

        this.canvas.addEventListener('touchmove', (e) => {
            e.preventDefault();
        });

        this.canvas.addEventListener('touchend', (e) => {
            const touchEndX = e.changedTouches[0].clientX;
            const touchEndY = e.changedTouches[0].clientY;
            
            const diffX = touchEndX - touchStartX;
            const diffY = touchEndY - touchStartY;
            
            if (Math.abs(diffX) > Math.abs(diffY)) {
                // Movimento horizontal
                if (diffX > 0) this.sendMove('right');
                else this.sendMove('left');
            } else {
                // Movimento vertical
                if (diffY > 0) this.sendMove('down');
                else this.sendMove('up');
            }
            
            e.preventDefault();
        });
    }

    setupSocketListeners() {
        this.socket.on('gameInit', (data) => {
            this.playerId = data.playerId;
            this.gridSize = data.gridSize;
            this.food = data.food;
            this.updateTileSize();
        });

        this.socket.on('gameState', (players) => {
            this.players.clear();
            players.forEach(player => {
                this.players.set(player.id, player);
                if (player.id === this.playerId) {
                    this.score = player.score;
                    this.updateScore();
                }
            });
            this.render();
            this.updatePlayerCount();
        });

        this.socket.on('foodUpdate', (food) => {
            this.food = food;
        });

        this.socket.on('foodEaten', (data) => {
            this.score = data.score;
            this.food = data.food;
            this.updateScore();
            this.showMessage('+10 pontos! 🎉', 1000);
        });

        this.socket.on('gameOver', (message) => {
            this.showMessage(message + ' Recomeçando...', 2000);
        });

        this.socket.on('playerLeft', (playerId) => {
            this.players.delete(playerId);
            this.updatePlayerCount();
        });
    }

    sendMove(direction) {
        this.socket.emit('move', direction);
    }

    updateTileSize() {
        this.tileSize = this.canvas.width / this.gridSize;
    }

    updateScore() {
        document.getElementById('score').textContent = this.score;
    }

    updatePlayerCount() {
        document.getElementById('playerCount').textContent = this.players.size;
    }

    showMessage(message, duration = 3000) {
        const messageEl = document.getElementById('gameMessage');
        messageEl.textContent = message;
        messageEl.style.display = 'block';
        
        setTimeout(() => {
            messageEl.style.display = 'none';
        }, duration);
    }

    render() {
        // Limpar canvas
        this.ctx.fillStyle = '#1a1a2e';
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

        // Desenhar grade
        this.drawGrid();

        // Desenhar comida
        this.drawFood();

        // Desenhar jogadores
        this.players.forEach((player, id) => {
            this.drawSnake(player, id === this.playerId);
        });
    }

    drawGrid() {
        this.ctx.strokeStyle = '#2d2d44';
        this.ctx.lineWidth = 0.5;
        
        for (let i = 0; i <= this.gridSize; i++) {
            // Linhas verticais
            this.ctx.beginPath();
            this.ctx.moveTo(i * this.tileSize, 0);
            this.ctx.lineTo(i * this.tileSize, this.canvas.height);
            this.ctx.stroke();

            // Linhas horizontais
            this.ctx.beginPath();
            this.ctx.moveTo(0, i * this.tileSize);
            this.ctx.lineTo(this.canvas.width, i * this.tileSize);
            this.ctx.stroke();
        }
    }

    drawFood() {
        this.ctx.fillStyle = '#ff4757';
        this.ctx.beginPath();
        this.ctx.arc(
            (this.food.x + 0.5) * this.tileSize,
            (this.food.y + 0.5) * this.tileSize,
            this.tileSize * 0.4,
            0,
            Math.PI * 2
        );
        this.ctx.fill();

        // Brilho da comida
        this.ctx.fillStyle = '#ff6b81';
        this.ctx.beginPath();
        this.ctx.arc(
            (this.food.x + 0.3) * this.tileSize,
            (this.food.y + 0.3) * this.tileSize,
            this.tileSize * 0.15,
            0,
            Math.PI * 2
        );
        this.ctx.fill();
    }

    drawSnake(player, isCurrentPlayer) {
        const { snake, color } = player;

        // Desenhar corpo
        snake.forEach((segment, index) => {
            const alpha = index === 0 ? 1 : 0.7; // Cabeça mais opaca
            this.ctx.fillStyle = this.hexToRgba(color, alpha);
            
            this.ctx.fillRect(
                segment.x * this.tileSize,
                segment.y * this.tileSize,
                this.tileSize,
                this.tileSize
            );

            // Bordas arredondadas
            this.ctx.strokeStyle = this.hexToRgba(color, 0.9);
            this.ctx.lineWidth = 2;
            this.ctx.strokeRect(
                segment.x * this.tileSize,
                segment.y * this.tileSize,
                this.tileSize,
                this.tileSize
            );

            // Olhos na cabeça
            if (index === 0) {
                this.drawEyes(segment, player.direction, isCurrentPlayer);
            }
        });
    }

    drawEyes(head, direction, isCurrentPlayer) {
        const eyeSize = this.tileSize * 0.15;
        const offset = this.tileSize * 0.25;
        
        this.ctx.fillStyle = isCurrentPlayer ? '#ffffff' : '#f1f2f6';
        
        switch(direction) {
            case 'up':
            case 'down':
                // Olhos horizontais
                this.ctx.beginPath();
                this.ctx.arc(
                    (head.x + 0.3) * this.tileSize,
                    (head.y + 0.3) * this.tileSize,
                    eyeSize, 0, Math.PI * 2
                );
                this.ctx.fill();
                
                this.ctx.beginPath();
                this.ctx.arc(
                    (head.x + 0.7) * this.tileSize,
                    (head.y + 0.3) * this.tileSize,
                    eyeSize, 0, Math.PI * 2
                );
                this.ctx.fill();
                break;
                
            case 'left':
            case 'right':
                // Olhos verticais
                this.ctx.beginPath();
                this.ctx.arc(
                    (head.x + 0.3) * this.tileSize,
                    (head.y + 0.3) * this.tileSize,
                    eyeSize, 0, Math.PI * 2
                );
                this.ctx.fill();
                
                this.ctx.beginPath();
                this.ctx.arc(
                    (head.x + 0.3) * this.tileSize,
                    (head.y + 0.7) * this.tileSize,
                    eyeSize, 0, Math.PI * 2
                );
                this.ctx.fill();
                break;
        }
    }

    hexToRgba(hex, alpha) {
        // Converte HSL para RGB (simplificado)
        if (hex.startsWith('hsl')) {
            const match = hex.match(/hsl\((\d+),\s*(\d+)%,\s*(\d+)%\)/);
            if (match) {
                const h = parseInt(match[1]);
                const s = parseInt(match[2]) / 100;
                const l = parseInt(match[3]) / 100;
                
                const hue2rgb = (p, q, t) => {
                    if (t < 0) t += 1;
                    if (t > 1) t -= 1;
                    if (t < 1/6) return p + (q - p) * 6 * t;
                    if (t < 1/2) return q;
                    if (t < 2/3) return p + (q - p) * (2/3 - t) * 6;
                    return p;
                };
                
                let r, g, b;
                if (s === 0) {
                    r = g = b = l;
                } else {
                    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
                    const p = 2 * l - q;
                    r = hue2rgb(p, q, h / 360 + 1/3);
                    g = hue2rgb(p, q, h / 360);
                    b = hue2rgb(p, q, h / 360 - 1/3);
                }
                
                return `rgba(${Math.round(r * 255)}, ${Math.round(g * 255)}, ${Math.round(b * 255)}, ${alpha})`;
            }
        }
        
        // Fallback para cores hex
        return hex + Math.floor(alpha * 255).toString(16).padStart(2, '0');
    }
}

// Inicializar o jogo quando a página carregar
document.addEventListener('DOMContentLoaded', () => {
    new SnakeGame();
});