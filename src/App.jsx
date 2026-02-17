import React, { useState, useEffect, useRef } from 'react';
import { X, Plus, Upload, Play, Pause, Pencil, Eraser, Circle, Layers, RotateCcw, RotateCw, Trash2, Copy, Heart, MessageCircle, Download, Filter, Eye, EyeOff, Type, Square } from 'lucide-react';

// ============================================================================
// CONSTANTES Y TIPOS
// ============================================================================

const ITEM_TYPES = {
    PHOTO: 'PHOTO',
    NOTE: 'NOTE',
    VIDEO: 'VIDEO',
    AUDIO: 'AUDIO',
    DRAWING: 'DRAWING'
};

const USERS = {
    ANGEL: {
        name: 'Angel',
        password: 'angel123',
        color: 'from-cyan-400 to-blue-600',
        avatar: '/perfil_2Asset_5.png'
    },
    VANIA: {
        name: 'Vania',
        password: 'vania123',
        color: 'from-pink-400 to-fuchsia-600',
        avatar: '/perfil_1Asset_4.png'
    }
};

const MAX_NOTE_LENGTH = 1000;

// ============================================================================
// ALGORITMO DEL CORAZÓN
// ============================================================================

const heartShape = (t) => {
    const x = 16 * Math.pow(Math.sin(t), 3);
    const y = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
    return { x, y };
};

const generateHeartPositions = (count) => {
    const positions = [];
    const goldenAngle = 137.508 * (Math.PI / 180);

    for (let i = 0; i < count; i++) {
        const angle = i * goldenAngle;
        const radius = Math.sqrt(i + 1) * 8;

        let x = radius * Math.cos(angle);
        let y = radius * Math.sin(angle);

        const heartT = angle % (2 * Math.PI);
        const heart = heartShape(heartT);
        const mixFactor = Math.min(i / (count * 0.7), 1);

        x = x * (1 - mixFactor) + heart.x * 10 * mixFactor;
        y = y * (1 - mixFactor) + heart.y * 10 * mixFactor;

        const rotation = ((i * 47) % 60) - 30;

        positions.push({
            x: x + 400,
            y: y + 350,
            rotation,
            scale: 0.9 + (Math.sin(i) * 0.2),
            zIndex: count - i
        });
    }

    return positions;
};

// ============================================================================
// COMPONENTE DE CANVAS DE DIBUJO MEJORADO
// ============================================================================

const DrawingCanvas = ({ onSave, onClose }) => {
    const canvasRef = useRef(null);
    const textInputRef = useRef(null);
    const [isDrawing, setIsDrawing] = useState(false);
    const [tool, setTool] = useState('pen');
    const [color, setColor] = useState('#000000');
    const [brushSize, setBrushSize] = useState(3);
    const [showColorPicker, setShowColorPicker] = useState(false);
    const [brightness, setBrightness] = useState(100);
    const [saturation, setSaturation] = useState(100);
    const [layers, setLayers] = useState([
        { id: 1, name: 'Capa 1', visible: true, opacity: 100, canvas: null }
    ]);
    const [currentLayer, setCurrentLayer] = useState(0);
    const [history, setHistory] = useState([]);
    const [historyStep, setHistoryStep] = useState(-1);
    const [lastPoint, setLastPoint] = useState(null);
    const [startPoint, setStartPoint] = useState(null);
    const [selectedShape, setSelectedShape] = useState('rectangle');
    const [textMode, setTextMode] = useState(false);
    const [textPosition, setTextPosition] = useState(null);
    const [textValue, setTextValue] = useState('');
    const [fontSize, setFontSize] = useState(24);

    const predefinedColors = [
        '#EF4444', '#8B5CF6', '#6B7280', '#000000',
        '#F97316', '#7C3AED', '#F9A8D4',
        '#FB923C', '#4338CA', '#FCD34D',
        '#FACC15', '#059669', '#38BDF8',
        '#84CC16', '#10B981', '#6EE7B7',
    ];

    useEffect(() => {
        const canvas = canvasRef.current;
        if (canvas) {
            const ctx = canvas.getContext('2d');
            ctx.fillStyle = 'white';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            saveToHistory();
        }
    }, []);

    const saveToHistory = () => {
        const canvas = canvasRef.current;
        if (canvas) {
            const imageData = canvas.toDataURL();
            const newHistory = history.slice(0, historyStep + 1);
            setHistory([...newHistory, imageData]);
            setHistoryStep(historyStep + 1);
        }
    };

    const getMousePos = (e) => {
        const canvas = canvasRef.current;
        const rect = canvas.getBoundingClientRect();
        const scaleX = canvas.width / rect.width;
        const scaleY = canvas.height / rect.height;

        return {
            x: (e.clientX - rect.left) * scaleX,
            y: (e.clientY - rect.top) * scaleY
        };
    };

    const applyColorAdjustments = (baseColor) => {
        // Convertir hex a HSL y aplicar ajustes
        const r = parseInt(baseColor.slice(1, 3), 16) / 255;
        const g = parseInt(baseColor.slice(3, 5), 16) / 255;
        const b = parseInt(baseColor.slice(5, 7), 16) / 255;

        // Aplicar brillo y saturación
        const max = Math.max(r, g, b);
        const min = Math.min(r, g, b);
        let h, s, l = (max + min) / 2;

        if (max === min) {
            h = s = 0;
        } else {
            const d = max - min;
            s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
            switch (max) {
                case r: h = ((g - b) / d + (g < b ? 6 : 0)) / 6; break;
                case g: h = ((b - r) / d + 2) / 6; break;
                case b: h = ((r - g) / d + 4) / 6; break;
            }
        }

        // Ajustar saturación y luminosidad
        s = Math.min(1, s * (saturation / 100));
        l = Math.min(1, l * (brightness / 100));

        return `hsl(${h * 360}, ${s * 100}%, ${l * 100}%)`;
    };

    const floodFill = (x, y, fillColor) => {
        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const pixels = imageData.data;

        const targetColor = getPixelColor(pixels, x, y, canvas.width);
        const replacementColor = hexToRgb(fillColor);

        if (colorsMatch(targetColor, replacementColor)) return;

        const stack = [[Math.floor(x), Math.floor(y)]];

        while (stack.length > 0) {
            const [currentX, currentY] = stack.pop();
            const index = (currentY * canvas.width + currentX) * 4;

            if (currentX < 0 || currentX >= canvas.width || currentY < 0 || currentY >= canvas.height) continue;
            if (!colorsMatch(getPixelColor(pixels, currentX, currentY, canvas.width), targetColor)) continue;

            pixels[index] = replacementColor.r;
            pixels[index + 1] = replacementColor.g;
            pixels[index + 2] = replacementColor.b;
            pixels[index + 3] = 255;

            stack.push([currentX + 1, currentY]);
            stack.push([currentX - 1, currentY]);
            stack.push([currentX, currentY + 1]);
            stack.push([currentX, currentY - 1]);
        }

        ctx.putImageData(imageData, 0, 0);
    };

    const getPixelColor = (pixels, x, y, width) => {
        const index = (y * width + x) * 4;
        return {
            r: pixels[index],
            g: pixels[index + 1],
            b: pixels[index + 2],
            a: pixels[index + 3]
        };
    };

    const hexToRgb = (hex) => {
        const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
        return result ? {
            r: parseInt(result[1], 16),
            g: parseInt(result[2], 16),
            b: parseInt(result[3], 16)
        } : { r: 0, g: 0, b: 0 };
    };

    const colorsMatch = (color1, color2, tolerance = 0) => {
        return Math.abs(color1.r - color2.r) <= tolerance &&
            Math.abs(color1.g - color2.g) <= tolerance &&
            Math.abs(color1.b - color2.b) <= tolerance;
    };

    const startDrawing = (e) => {
        const pos = getMousePos(e);
        setStartPoint(pos);

        if (tool === 'fill') {
            floodFill(pos.x, pos.y, applyColorAdjustments(color));
            saveToHistory();
            return;
        }

        if (tool === 'text') {
            setTextMode(true);
            setTextPosition(pos);
            setTextValue('');
            return;
        }

        setIsDrawing(true);
        setLastPoint(pos);

        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');

        const adjustedColor = applyColorAdjustments(color);
        ctx.strokeStyle = tool === 'eraser' ? 'white' : adjustedColor;
        ctx.fillStyle = adjustedColor;
        ctx.lineWidth = tool === 'eraser' ? brushSize * 3 :
            tool === 'marker' ? brushSize * 2 : brushSize;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.globalAlpha = tool === 'marker' ? 0.6 : 1;

        if (tool === 'pen' || tool === 'brush' || tool === 'eraser' || tool === 'marker') {
            ctx.beginPath();
            ctx.moveTo(pos.x, pos.y);
        }
    };

    const draw = (e) => {
        if (!isDrawing) return;
        if (tool === 'shape' || tool === 'radio') return; // Las formas se dibujan en mouseup

        const pos = getMousePos(e);
        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');

        if (lastPoint) {
            ctx.beginPath();
            ctx.moveTo(lastPoint.x, lastPoint.y);
            ctx.lineTo(pos.x, pos.y);
            ctx.stroke();
        }

        setLastPoint(pos);
    };

    const stopDrawing = (e) => {
        if (!isDrawing) return;

        const pos = getMousePos(e);
        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');

        if (tool === 'shape') {
            const width = pos.x - startPoint.x;
            const height = pos.y - startPoint.y;

            ctx.fillStyle = applyColorAdjustments(color);
            ctx.strokeStyle = applyColorAdjustments(color);
            ctx.lineWidth = brushSize;

            switch (selectedShape) {
                case 'rectangle':
                    ctx.fillRect(startPoint.x, startPoint.y, width, height);
                    break;
                case 'circle':
                    const radius = Math.sqrt(width * width + height * height);
                    ctx.beginPath();
                    ctx.arc(startPoint.x, startPoint.y, radius, 0, 2 * Math.PI);
                    ctx.fill();
                    break;
                case 'triangle':
                    ctx.beginPath();
                    ctx.moveTo(startPoint.x, startPoint.y);
                    ctx.lineTo(pos.x, pos.y);
                    ctx.lineTo(startPoint.x - width, pos.y);
                    ctx.closePath();
                    ctx.fill();
                    break;
                case 'line':
                    ctx.beginPath();
                    ctx.moveTo(startPoint.x, startPoint.y);
                    ctx.lineTo(pos.x, pos.y);
                    ctx.stroke();
                    break;
            }
        }

        if (tool === 'radio') {
            const radius = Math.sqrt(
                Math.pow(pos.x - startPoint.x, 2) + Math.pow(pos.y - startPoint.y, 2)
            );
            ctx.strokeStyle = applyColorAdjustments(color);
            ctx.lineWidth = brushSize;
            ctx.beginPath();
            ctx.arc(startPoint.x, startPoint.y, radius, 0, 2 * Math.PI);
            ctx.stroke();
        }

        setIsDrawing(false);
        setLastPoint(null);
        setStartPoint(null);
        saveToHistory();
    };

    const addText = () => {
        if (!textValue || !textPosition) return;

        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');

        ctx.font = `${fontSize}px Arial`;
        ctx.fillStyle = applyColorAdjustments(color);
        ctx.fillText(textValue, textPosition.x, textPosition.y);

        setTextMode(false);
        setTextValue('');
        setTextPosition(null);
        saveToHistory();
    };

    const undo = () => {
        if (historyStep > 0) {
            const canvas = canvasRef.current;
            const ctx = canvas.getContext('2d');
            const img = new Image();
            img.src = history[historyStep - 1];
            img.onload = () => {
                ctx.clearRect(0, 0, canvas.width, canvas.height);
                ctx.drawImage(img, 0, 0);
            };
            setHistoryStep(historyStep - 1);
        }
    };

    const redo = () => {
        if (historyStep < history.length - 1) {
            const canvas = canvasRef.current;
            const ctx = canvas.getContext('2d');
            const img = new Image();
            img.src = history[historyStep + 1];
            img.onload = () => {
                ctx.clearRect(0, 0, canvas.width, canvas.height);
                ctx.drawImage(img, 0, 0);
            };
            setHistoryStep(historyStep + 1);
        }
    };

    const clearCanvas = () => {
        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = 'white';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        saveToHistory();
    };

    const duplicateLayer = () => {
        const canvas = canvasRef.current;
        const dataUrl = canvas.toDataURL();
        const newLayer = {
            id: Date.now(),
            name: `Capa ${layers.length + 1}`,
            visible: true,
            opacity: 100,
            canvas: dataUrl
        };
        setLayers([...layers, newLayer]);
    };

    const toggleLayerVisibility = (index) => {
        const newLayers = [...layers];
        newLayers[index].visible = !newLayers[index].visible;
        setLayers(newLayers);
    };

    const saveDrawing = () => {
        const canvas = canvasRef.current;
        const dataUrl = canvas.toDataURL('image/png');
        onSave(dataUrl);
    };

    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-2xl shadow-2xl max-w-7xl w-full p-6" style={{ maxHeight: '95vh' }}>
                <div className="flex justify-between items-center mb-4">
                    <h2 className="text-2xl font-bold text-gray-800">+ dibujo nuevo</h2>
                    <button onClick={onClose} className="text-gray-500 hover:text-gray-700">
                        <X size={24} />
                    </button>
                </div>

                <div className="flex gap-4" style={{ height: 'calc(95vh - 140px)' }}>
                    {/* Canvas Principal */}
                    <div className="flex-1 bg-gray-100 rounded-lg p-4 overflow-auto relative">
                        <canvas
                            ref={canvasRef}
                            width={1200}
                            height={800}
                            className="bg-white border-2 border-gray-300 rounded cursor-crosshair w-full"
                            onMouseDown={startDrawing}
                            onMouseMove={draw}
                            onMouseUp={stopDrawing}
                            onMouseLeave={stopDrawing}
                            style={{ touchAction: 'none' }}
                        />

                        {/* Input de texto flotante */}
                        {textMode && textPosition && (
                            <div
                                className="absolute bg-white border-2 border-blue-500 rounded p-2"
                                style={{
                                    left: textPosition.x + 20,
                                    top: textPosition.y + 60
                                }}
                            >
                                <input
                                    ref={textInputRef}
                                    type="text"
                                    value={textValue}
                                    onChange={(e) => setTextValue(e.target.value)}
                                    onKeyPress={(e) => e.key === 'Enter' && addText()}
                                    placeholder="Escribe aquí..."
                                    autoFocus
                                    className="px-2 py-1 border rounded w-48 focus:outline-none"
                                    style={{ fontSize: `${fontSize}px` }}
                                />
                                <div className="flex gap-2 mt-2">
                                    <button
                                        onClick={addText}
                                        className="px-3 py-1 bg-blue-500 text-white rounded text-sm"
                                    >
                                        OK
                                    </button>
                                    <button
                                        onClick={() => {
                                            setTextMode(false);
                                            setTextValue('');
                                        }}
                                        className="px-3 py-1 bg-gray-300 rounded text-sm"
                                    >
                                        Cancelar
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Panel de Herramientas Lateral */}
                    <div className="w-24 flex flex-col gap-2 overflow-y-auto">
                        <button
                            onClick={() => setTool('pen')}
                            className={`p-3 rounded-lg transition-all ${tool === 'pen' ? 'bg-blue-500 text-white' : 'bg-gray-100 hover:bg-gray-200'}`}
                            title="Lápiz - Trazos finos"
                        >
                            <Pencil size={24} />
                        </button>

                        <button
                            onClick={() => setTool('marker')}
                            className={`p-3 rounded-lg transition-all ${tool === 'marker' ? 'bg-blue-500 text-white' : 'bg-gray-100 hover:bg-gray-200'}`}
                            title="Plumón - Marcador translúcido"
                        >
                            <div className="text-2xl">🖍️</div>
                        </button>

                        <button
                            onClick={() => setTool('brush')}
                            className={`p-3 rounded-lg transition-all ${tool === 'brush' ? 'bg-blue-500 text-white' : 'bg-gray-100 hover:bg-gray-200'}`}
                            title="Pincel - Trazos suaves"
                        >
                            <Circle size={24} />
                        </button>

                        <button
                            onClick={() => setTool('eraser')}
                            className={`p-3 rounded-lg transition-all ${tool === 'eraser' ? 'bg-blue-500 text-white' : 'bg-gray-100 hover:bg-gray-200'}`}
                            title="Borrador"
                        >
                            <Eraser size={24} />
                        </button>

                        <div className="border-t-2 border-gray-300 my-2"></div>

                        <button
                            onClick={() => setTool('fill')}
                            className={`p-3 rounded-lg transition-all ${tool === 'fill' ? 'bg-blue-500 text-white' : 'bg-gray-100 hover:bg-gray-200'}`}
                            title="Relleno - Bote de pintura"
                        >
                            <div className="text-2xl">🪣</div>
                        </button>

                        <button
                            onClick={() => setTool('shape')}
                            className={`p-3 rounded-lg transition-all ${tool === 'shape' ? 'bg-blue-500 text-white' : 'bg-gray-100 hover:bg-gray-200'}`}
                            title="Formas geométricas"
                        >
                            <Square size={24} />
                        </button>

                        <button
                            onClick={() => setTool('radio')}
                            className={`p-3 rounded-lg transition-all ${tool === 'radio' ? 'bg-blue-500 text-white' : 'bg-gray-100 hover:bg-gray-200'}`}
                            title="Radio - Círculos y circunferencias"
                        >
                            <Circle size={24} className="stroke-2" />
                        </button>

                        <button
                            onClick={() => setTool('text')}
                            className={`p-3 rounded-lg transition-all ${tool === 'text' ? 'bg-blue-500 text-white' : 'bg-gray-100 hover:bg-gray-200'}`}
                            title="Texto"
                        >
                            <Type size={24} />
                        </button>

                        <div className="border-t-2 border-gray-300 my-2"></div>

                        {/* Paleta de Colores Rápida */}
                        <div className="grid grid-cols-3 gap-1 p-2 bg-gray-100 rounded-lg">
                            {predefinedColors.map((c) => (
                                <button
                                    key={c}
                                    onClick={() => setColor(c)}
                                    className={`w-6 h-6 rounded ${color === c ? 'ring-2 ring-blue-500 scale-110' : ''}`}
                                    style={{ backgroundColor: c }}
                                />
                            ))}
                        </div>

                        <button
                            onClick={() => setShowColorPicker(!showColorPicker)}
                            className="w-full h-12 rounded-lg border-2 border-gray-300 flex items-center justify-center relative overflow-hidden"
                            style={{ background: `linear-gradient(135deg, ${applyColorAdjustments(color)} 0%, ${applyColorAdjustments(color)} 50%, transparent 50%)` }}
                        >
                            <Circle size={20} style={{ color: applyColorAdjustments(color) }} />
                        </button>
                    </div>

                    {/* Panel de Capas y Controles */}
                    <div className="w-72 bg-gray-50 rounded-lg p-4 overflow-y-auto space-y-4">
                        {/* Controles de Color */}
                        <div className="bg-white rounded-lg p-4 space-y-3">
                            <h4 className="font-medium text-sm text-gray-700 flex items-center gap-2">
                                <Circle size={16} />
                                Control de Color
                            </h4>

                            {/* Saturación */}
                            <div>
                                <label className="text-xs text-gray-600 mb-1 block">
                                    Saturación: {saturation}%
                                </label>
                                <input
                                    type="range"
                                    min="0"
                                    max="200"
                                    value={saturation}
                                    onChange={(e) => setSaturation(parseInt(e.target.value))}
                                    className="w-full"
                                />
                            </div>

                            {/* Luminosidad/Brillo */}
                            <div>
                                <label className="text-xs text-gray-600 mb-1 block">
                                    Luminosidad: {brightness}%
                                </label>
                                <input
                                    type="range"
                                    min="0"
                                    max="200"
                                    value={brightness}
                                    onChange={(e) => setBrightness(parseInt(e.target.value))}
                                    className="w-full"
                                />
                            </div>

                            {/* Preview del color actual */}
                            <div className="flex items-center gap-2">
                                <div
                                    className="w-12 h-12 rounded border-2 border-gray-300"
                                    style={{ backgroundColor: applyColorAdjustments(color) }}
                                />
                                <div className="text-xs text-gray-600">
                                    Color actual con ajustes
                                </div>
                            </div>
                        </div>

                        {/* Selector de Forma (cuando tool es 'shape') */}
                        {tool === 'shape' && (
                            <div className="bg-white rounded-lg p-4 space-y-2">
                                <h4 className="font-medium text-sm text-gray-700">Seleccionar Forma</h4>
                                <div className="grid grid-cols-2 gap-2">
                                    {['rectangle', 'circle', 'triangle', 'line'].map((shape) => (
                                        <button
                                            key={shape}
                                            onClick={() => setSelectedShape(shape)}
                                            className={`p-3 rounded border-2 transition-all ${selectedShape === shape
                                                    ? 'border-blue-500 bg-blue-50'
                                                    : 'border-gray-300 hover:border-blue-300'
                                                }`}
                                        >
                                            <div className="text-sm capitalize">{shape}</div>
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Tamaño de fuente (cuando tool es 'text') */}
                        {tool === 'text' && (
                            <div className="bg-white rounded-lg p-4 space-y-2">
                                <h4 className="font-medium text-sm text-gray-700">Tamaño de Texto</h4>
                                <input
                                    type="range"
                                    min="12"
                                    max="72"
                                    value={fontSize}
                                    onChange={(e) => setFontSize(parseInt(e.target.value))}
                                    className="w-full"
                                />
                                <div className="text-center text-sm text-gray-600">{fontSize}px</div>
                            </div>
                        )}

                        {/* Panel de Capas */}
                        <div className="bg-white rounded-lg p-4">
                            <div className="flex justify-between items-center mb-4">
                                <span className="font-medium text-sm text-gray-700">capas</span>
                                <Layers size={18} />
                            </div>

                            {layers.map((layer, idx) => (
                                <div
                                    key={layer.id}
                                    className={`p-3 mb-2 rounded-lg cursor-pointer transition-all ${currentLayer === idx ? 'bg-blue-100 border-2 border-blue-500' : 'bg-gray-50 border-2 border-gray-200'
                                        }`}
                                    onClick={() => setCurrentLayer(idx)}
                                >
                                    <div className="flex items-center gap-2">
                                        <button
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                toggleLayerVisibility(idx);
                                            }}
                                            className="text-gray-600 hover:text-gray-800"
                                        >
                                            {layer.visible ? <Eye size={16} /> : <EyeOff size={16} />}
                                        </button>
                                        <div className="w-8 h-8 bg-gray-200 rounded flex items-center justify-center text-xs font-bold">
                                            {idx + 1}
                                        </div>
                                        <div className="flex-1">
                                            <div className="text-xs font-medium">{layer.name}</div>
                                            <div className="text-xs text-gray-500">{layer.opacity}%</div>
                                        </div>
                                        <button className="text-gray-400 hover:text-gray-600">
                                            <div className="flex flex-col gap-0.5">
                                                <div className="w-1 h-1 bg-gray-400 rounded-full"></div>
                                                <div className="w-1 h-1 bg-gray-400 rounded-full"></div>
                                                <div className="w-1 h-1 bg-gray-400 rounded-full"></div>
                                            </div>
                                        </button>
                                    </div>
                                </div>
                            ))}

                            <button
                                onClick={duplicateLayer}
                                className="w-full mt-4 p-2 bg-gray-100 border-2 border-gray-300 rounded-lg hover:bg-gray-200 flex items-center justify-center gap-2"
                            >
                                <Layers size={16} />
                                <span className="text-sm">Añadir capa</span>
                            </button>
                        </div>
                    </div>
                </div>

                {/* Controles Inferiores */}
                <div className="flex justify-between items-center mt-4 pt-4 border-t-2 border-gray-200">
                    <div className="flex gap-2">
                        <button
                            onClick={undo}
                            disabled={historyStep <= 0}
                            className="p-3 rounded-lg bg-gray-100 hover:bg-gray-200 disabled:opacity-50 disabled:cursor-not-allowed"
                            title="Deshacer"
                        >
                            <RotateCcw size={20} />
                        </button>
                        <button
                            onClick={redo}
                            disabled={historyStep >= history.length - 1}
                            className="p-3 rounded-lg bg-gray-100 hover:bg-gray-200 disabled:opacity-50 disabled:cursor-not-allowed"
                            title="Rehacer"
                        >
                            <RotateCw size={20} />
                        </button>
                        <button
                            onClick={clearCanvas}
                            className="p-3 rounded-lg bg-gray-100 hover:bg-gray-200"
                            title="Limpiar"
                        >
                            <Trash2 size={20} />
                        </button>
                        <button
                            onClick={duplicateLayer}
                            className="p-3 rounded-lg bg-gray-100 hover:bg-gray-200"
                            title="Duplicar capa"
                        >
                            <Copy size={20} />
                        </button>
                    </div>

                    <div className="flex items-center gap-4">
                        <div className="flex items-center gap-2">
                            <label className="text-sm text-gray-600">Grosor:</label>
                            <input
                                type="range"
                                min="1"
                                max="50"
                                value={brushSize}
                                onChange={(e) => setBrushSize(parseInt(e.target.value))}
                                className="w-32"
                            />
                            <span className="text-sm text-gray-600 w-12">{brushSize}px</span>
                        </div>

                        {showColorPicker && (
                            <input
                                type="color"
                                value={color}
                                onChange={(e) => setColor(e.target.value)}
                                className="h-10 w-20 rounded cursor-pointer"
                            />
                        )}
                    </div>

                    <div className="flex gap-2">
                        <button
                            onClick={onClose}
                            className="px-6 py-2 rounded-lg bg-gray-200 hover:bg-gray-300"
                        >
                            Cancelar
                        </button>
                        <button
                            onClick={saveDrawing}
                            className="px-6 py-2 rounded-lg bg-gradient-to-r from-pink-500 to-fuchsia-500 text-white hover:from-pink-600 hover:to-fuchsia-600"
                        >
                            Guardar Dibujo
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

// ============================================================================
// COMPONENTE PRINCIPAL
// ============================================================================

export default function MemoryGalleryComplete() {
    const [currentScreen, setCurrentScreen] = useState('splash');
    const [selectedUser, setSelectedUser] = useState(null);
    const [password, setPassword] = useState('');
    const [memories, setMemories] = useState([]);
    const [selectedItem, setSelectedItem] = useState(null);
    const [showAddModal, setShowAddModal] = useState(false);
    const [showDrawingCanvas, setShowDrawingCanvas] = useState(false);
    const [newItemType, setNewItemType] = useState(ITEM_TYPES.PHOTO);
    const [noteText, setNoteText] = useState('');
    const [fileUrl, setFileUrl] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [showToast, setShowToast] = useState(false);
    const [toastMessage, setToastMessage] = useState('');

    // Nuevas características
    const [filterBy, setFilterBy] = useState('all'); // 'all', 'Angel', 'Vania', 'favorites'
    const [showComments, setShowComments] = useState(false);
    const [newComment, setNewComment] = useState('');

    const audioRef = useRef(null);
    const [isPlaying, setIsPlaying] = useState(false);

    useEffect(() => {
        if (selectedUser) {
            loadMemories();
            const interval = setInterval(loadMemories, 5000);
            return () => clearInterval(interval);
        }
    }, [selectedUser]);

    const loadMemories = async () => {
        if (!selectedUser) return;

        try {
            const key = 'gallery-memories-shared';
            const result = await window.storage.get(key, true);
            if (result) {
                setMemories(JSON.parse(result.value));
            } else {
                const demoData = [
                    {
                        id: '1',
                        type: ITEM_TYPES.PHOTO,
                        imageUrl: 'https://images.unsplash.com/photo-1518568814500-bf0f8d125f46?w=400',
                        timestamp: Date.now() - 1000000,
                        uploadedBy: 'Angel',
                        favorites: [],
                        comments: []
                    },
                    {
                        id: '2',
                        type: ITEM_TYPES.NOTE,
                        textContent: 'Te amo más cada día que pasa. ❤️',
                        timestamp: Date.now() - 900000,
                        uploadedBy: 'Vania',
                        favorites: ['Angel'],
                        comments: [{ user: 'Angel', text: 'Yo también te amo ❤️', timestamp: Date.now() - 800000 }]
                    }
                ];
                setMemories(demoData);
                await window.storage.set(key, JSON.stringify(demoData), true);
            }
        } catch (error) {
            console.error('Error loading memories:', error);
            setMemories([]);
        } finally {
            setIsLoading(false);
        }
    };

    const saveMemories = async (updatedMemories) => {
        if (!selectedUser) return;

        try {
            const key = 'gallery-memories-shared';
            await window.storage.set(key, JSON.stringify(updatedMemories), true);
            setMemories(updatedMemories);
        } catch (error) {
            console.error('Error saving memories:', error);
        }
    };

    const showToastNotification = (message) => {
        setToastMessage(message);
        setShowToast(true);
        setTimeout(() => setShowToast(false), 3000);
    };

    const handleLogin = () => {
        if (password === selectedUser.password) {
            setCurrentScreen('gallery');
            setPassword('');
        } else {
            alert('Contraseña incorrecta');
        }
    };

    const addMemory = async () => {
        if (!fileUrl.trim() && newItemType !== ITEM_TYPES.NOTE) return;
        if (newItemType === ITEM_TYPES.NOTE && noteText.trim().length === 0) return;

        const newMemory = {
            id: Date.now().toString(),
            type: newItemType,
            timestamp: Date.now(),
            uploadedBy: selectedUser.name,
            favorites: [],
            comments: [],
            ...(newItemType === ITEM_TYPES.NOTE
                ? { textContent: noteText }
                : newItemType === ITEM_TYPES.DRAWING
                    ? { drawingUrl: fileUrl }
                    : { [`${newItemType.toLowerCase()}Url`]: fileUrl })
        };

        const updatedMemories = [...memories, newMemory];
        await saveMemories(updatedMemories);

        setNoteText('');
        setFileUrl('');
        setShowAddModal(false);

        showToastNotification('✨ Memoria guardada y visible para ambos');
    };

    const handleDrawingSave = (dataUrl) => {
        const newMemory = {
            id: Date.now().toString(),
            type: ITEM_TYPES.DRAWING,
            drawingUrl: dataUrl,
            timestamp: Date.now(),
            uploadedBy: selectedUser.name,
            favorites: [],
            comments: []
        };

        const updatedMemories = [...memories, newMemory];
        saveMemories(updatedMemories);
        setShowDrawingCanvas(false);

        showToastNotification('🎨 Dibujo guardado y visible para ambos');
    };

    // NUEVA: Eliminar memoria (solo propias)
    const deleteMemory = async (memoryId) => {
        const memory = memories.find(m => m.id === memoryId);
        if (memory.uploadedBy !== selectedUser.name) {
            showToastNotification('❌ Solo puedes eliminar tus propias memorias');
            return;
        }

        if (window.confirm('¿Estás seguro de eliminar esta memoria?')) {
            const updatedMemories = memories.filter(m => m.id !== memoryId);
            await saveMemories(updatedMemories);
            setSelectedItem(null);
            showToastNotification('🗑️ Memoria eliminada');
        }
    };

    // NUEVA: Toggle favorito
    const toggleFavorite = async (memoryId) => {
        const updatedMemories = memories.map(memory => {
            if (memory.id === memoryId) {
                const favorites = memory.favorites || [];
                const isFavorite = favorites.includes(selectedUser.name);

                return {
                    ...memory,
                    favorites: isFavorite
                        ? favorites.filter(u => u !== selectedUser.name)
                        : [...favorites, selectedUser.name]
                };
            }
            return memory;
        });

        await saveMemories(updatedMemories);
        showToastNotification('❤️ Favorito actualizado');
    };

    // NUEVA: Agregar comentario
    const addComment = async (memoryId) => {
        if (!newComment.trim()) return;

        const updatedMemories = memories.map(memory => {
            if (memory.id === memoryId) {
                return {
                    ...memory,
                    comments: [
                        ...(memory.comments || []),
                        {
                            user: selectedUser.name,
                            text: newComment,
                            timestamp: Date.now()
                        }
                    ]
                };
            }
            return memory;
        });

        await saveMemories(updatedMemories);
        setNewComment('');
        showToastNotification('💬 Comentario agregado');
    };

    // NUEVA: Descargar contenido
    const downloadContent = (memory) => {
        let url = '';
        let filename = '';

        switch (memory.type) {
            case ITEM_TYPES.PHOTO:
                url = memory.imageUrl || memory.photoUrl;
                filename = `foto-${memory.id}.jpg`;
                break;
            case ITEM_TYPES.DRAWING:
                url = memory.drawingUrl;
                filename = `dibujo-${memory.id}.png`;
                break;
            case ITEM_TYPES.VIDEO:
                url = memory.videoUrl;
                filename = `video-${memory.id}.mp4`;
                break;
            case ITEM_TYPES.AUDIO:
                url = memory.audioUrl;
                filename = `audio-${memory.id}.mp3`;
                break;
            case ITEM_TYPES.NOTE:
                const blob = new Blob([memory.textContent], { type: 'text/plain' });
                url = URL.createObjectURL(blob);
                filename = `nota-${memory.id}.txt`;
                break;
        }

        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);

        if (memory.type === ITEM_TYPES.NOTE) {
            URL.revokeObjectURL(url);
        }

        showToastNotification('📥 Descarga iniciada');
    };

    // Filtrado de memorias
    const filteredMemories = memories.filter(memory => {
        if (filterBy === 'all') return true;
        if (filterBy === 'favorites') return (memory.favorites || []).includes(selectedUser.name);
        return memory.uploadedBy === filterBy;
    });

    const positions = generateHeartPositions(filteredMemories.length);

    // Pantalla Splash
    if (currentScreen === 'splash') {
        return (
            <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-900 to-slate-900 flex items-center justify-center relative overflow-hidden">
                <div className="absolute inset-0 opacity-30">
                    <div className="absolute top-20 left-20 w-72 h-72 bg-blue-500 rounded-full blur-3xl"></div>
                    <div className="absolute bottom-20 right-20 w-96 h-96 bg-purple-500 rounded-full blur-3xl"></div>
                </div>

                <button
                    onClick={() => setCurrentScreen('profile')}
                    className="relative z-10 transform transition-all duration-300 hover:scale-105"
                >
                    <img
                        src="/boton_de_inicioAsset_2.png"
                        alt="Iniciar"
                        className="w-80 drop-shadow-2xl"
                        onError={(e) => {
                            e.target.style.display = 'none';
                            e.target.parentElement.innerHTML = '<div class="bg-gradient-to-r from-pink-500 to-fuchsia-600 text-white text-3xl font-bold py-8 px-16 rounded-full shadow-2xl">Iniciar</div>';
                        }}
                    />
                </button>
            </div>
        );
    }

    // Pantalla de Selección de Perfil
    if (currentScreen === 'profile') {
        return (
            <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-900 to-slate-900 flex flex-col items-center justify-center relative overflow-hidden p-8">
                <div className="absolute inset-0 opacity-30">
                    <div className="absolute top-20 left-20 w-72 h-72 bg-blue-500 rounded-full blur-3xl"></div>
                    <div className="absolute bottom-20 right-20 w-96 h-96 bg-fuchsia-500 rounded-full blur-3xl"></div>
                </div>

                <div className="relative z-10 mb-16">
                    <img
                        src="/boton_de_selección_de_perfilAsset_3.png"
                        alt="¿Quién Eres?"
                        className="w-96 drop-shadow-2xl"
                        onError={(e) => {
                            e.target.style.display = 'none';
                            e.target.parentElement.innerHTML = '<div class="text-white text-5xl font-bold">¿Quién Eres?</div>';
                        }}
                    />
                </div>

                <div className="relative z-10 flex gap-16">
                    <button
                        onClick={() => {
                            setSelectedUser(USERS.ANGEL);
                            setCurrentScreen('password');
                        }}
                        className="group transform transition-all duration-300 hover:scale-110"
                    >
                        <div className="relative">
                            <div className={`absolute inset-0 bg-gradient-to-br ${USERS.ANGEL.color} rounded-full blur-2xl opacity-60 group-hover:opacity-100 transition-opacity`}></div>
                            <img
                                src={USERS.ANGEL.avatar}
                                alt="Angel"
                                className="relative w-64 h-64 rounded-full shadow-2xl"
                                onError={(e) => {
                                    e.target.style.display = 'none';
                                    e.target.parentElement.innerHTML = '<div class="relative w-64 h-64 rounded-full bg-gradient-to-br from-cyan-400 to-blue-600 flex items-center justify-center text-white text-6xl font-bold shadow-2xl">A</div>';
                                }}
                            />
                            <div className="absolute -bottom-6 left-1/2 transform -translate-x-1/2 bg-white px-6 py-2 rounded-full shadow-lg">
                                <span className="text-2xl font-bold text-blue-600">Angel</span>
                            </div>
                        </div>
                    </button>

                    <button
                        onClick={() => {
                            setSelectedUser(USERS.VANIA);
                            setCurrentScreen('password');
                        }}
                        className="group transform transition-all duration-300 hover:scale-110"
                    >
                        <div className="relative">
                            <div className={`absolute inset-0 bg-gradient-to-br ${USERS.VANIA.color} rounded-full blur-2xl opacity-60 group-hover:opacity-100 transition-opacity`}></div>
                            <img
                                src={USERS.VANIA.avatar}
                                alt="Vania"
                                className="relative w-64 h-64 rounded-full shadow-2xl"
                                onError={(e) => {
                                    e.target.style.display = 'none';
                                    e.target.parentElement.innerHTML = '<div class="relative w-64 h-64 rounded-full bg-gradient-to-br from-pink-400 to-fuchsia-600 flex items-center justify-center text-white text-6xl font-bold shadow-2xl">V</div>';
                                }}
                            />
                            <div className="absolute -bottom-6 left-1/2 transform -translate-x-1/2 bg-white px-6 py-2 rounded-full shadow-lg">
                                <span className="text-2xl font-bold text-fuchsia-600">Vania</span>
                            </div>
                        </div>
                    </button>
                </div>
            </div>
        );
    }

    // Pantalla de Contraseña
    if (currentScreen === 'password') {
        return (
            <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-900 to-slate-900 flex flex-col items-center justify-center relative overflow-hidden p-8">
                <div className="absolute inset-0 opacity-30">
                    <div className={`absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-gradient-to-br ${selectedUser.color} rounded-full blur-3xl`}></div>
                </div>

                <div className="relative z-10 flex flex-col items-center">
                    <div className="mb-12">
                        <div className="relative">
                            <div className={`absolute inset-0 bg-gradient-to-br ${selectedUser.color} rounded-full blur-2xl opacity-80`}></div>
                            <img
                                src={selectedUser.avatar}
                                alt={selectedUser.name}
                                className="relative w-48 h-48 rounded-full shadow-2xl"
                                onError={(e) => {
                                    e.target.style.display = 'none';
                                    e.target.parentElement.innerHTML = `<div class="relative w-48 h-48 rounded-full bg-gradient-to-br ${selectedUser.color} flex items-center justify-center text-white text-6xl font-bold shadow-2xl">${selectedUser.name[0]}</div>`;
                                }}
                            />
                        </div>
                        <div className="mt-6 text-center">
                            <span className="text-4xl font-bold text-white drop-shadow-lg">{selectedUser.name}</span>
                        </div>
                    </div>

                    <div className="w-full max-w-md">
                        <input
                            type="password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            onKeyPress={(e) => e.key === 'Enter' && handleLogin()}
                            placeholder="Contraseña *"
                            className="w-full px-8 py-4 text-xl text-white placeholder-gray-400 bg-slate-800 bg-opacity-50 backdrop-blur-lg border-2 border-slate-600 rounded-full focus:border-fuchsia-500 focus:outline-none shadow-xl"
                        />

                        <button
                            onClick={handleLogin}
                            className={`w-full mt-6 px-8 py-4 text-xl font-bold text-white bg-gradient-to-r ${selectedUser.color} rounded-full shadow-2xl transform transition-all hover:scale-105`}
                        >
                            Entrar
                        </button>

                        <button
                            onClick={() => {
                                setCurrentScreen('profile');
                                setSelectedUser(null);
                                setPassword('');
                            }}
                            className="w-full mt-4 px-8 py-4 text-lg text-gray-400 hover:text-white transition-colors"
                        >
                            ← Volver
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    // Galería Principal
    return (
        <div className="min-h-screen relative overflow-hidden">
            {/* Video de fondo */}
            <video
                autoPlay
                loop
                muted
                playsInline
                className="absolute inset-0 w-full h-full object-cover"
                style={{ zIndex: 0 }}
            >
                <source src="/https://ksqwaqdmhkfsocqsqdja.supabase.co/storage/v1/object/public/memorias/system/background.mp4" type="video/mp4" />
            </video>

            {/* Overlay semi-transparente para mejorar legibilidad */}
            <div className="absolute inset-0 bg-white bg-opacity-20" style={{ zIndex: 1 }}></div>

            {/* Contenido de la galería */}
            <div className="relative" style={{ zIndex: 2 }}>

                {/* Barra de filtros superior */}
                <div className="absolute top-6 right-32 z-10">
                    <div className="bg-white bg-opacity-90 backdrop-blur-lg rounded-2xl shadow-xl p-3 flex items-center gap-4">
                        <div className="flex items-center gap-2">
                            <Filter size={20} className="text-gray-600" />
                            <select
                                value={filterBy}
                                onChange={(e) => setFilterBy(e.target.value)}
                                className="bg-transparent text-sm font-medium text-gray-700 focus:outline-none cursor-pointer"
                            >
                                <option value="all">Todas ({memories.length})</option>
                                <option value="Angel">Angel ({memories.filter(m => m.uploadedBy === 'Angel').length})</option>
                                <option value="Vania">Vania ({memories.filter(m => m.uploadedBy === 'Vania').length})</option>
                                <option value="favorites">Favoritos ({memories.filter(m => (m.favorites || []).includes(selectedUser.name)).length})</option>
                            </select>
                        </div>
                        <div className="w-px h-6 bg-gray-300"></div>
                        <div className="flex items-center gap-2">
                            <div className="w-3 h-3 bg-green-500 rounded-full animate-pulse"></div>
                            <span className="text-sm text-gray-600">Auto-sync</span>
                        </div>
                    </div>
                </div>

                {/* Avatar del usuario */}
                <div className="absolute top-6 left-6 z-10">
                    <div className="bg-white rounded-3xl shadow-xl p-3 flex items-center gap-3">
                        <img
                            src={selectedUser.avatar}
                            alt={selectedUser.name}
                            className="w-16 h-16 rounded-full"
                            onError={(e) => {
                                e.target.style.display = 'none';
                                e.target.parentElement.innerHTML = `<div class="w-16 h-16 rounded-full bg-gradient-to-br ${selectedUser.color} flex items-center justify-center text-white text-2xl font-bold">${selectedUser.name[0]}</div>`;
                            }}
                        />
                        <span className="font-bold text-lg pr-2">{selectedUser.name}</span>
                    </div>
                </div>

                {/* Botón de cerrar sesión */}
                <button
                    onClick={() => {
                        setCurrentScreen('profile');
                        setSelectedUser(null);
                    }}
                    className="absolute top-6 right-6 z-10 bg-white rounded-full p-4 shadow-xl hover:shadow-2xl transition-all"
                >
                    <X size={24} className="text-gray-700" />
                </button>

                {/* Collage de Corazón */}
                <div className="relative w-full h-screen flex items-center justify-center pt-32">
                    <div className="relative" style={{ width: '800px', height: '700px' }}>
                        {filteredMemories.map((memory, index) => {
                            const pos = positions[index];
                            if (!pos) return null;

                            const isFavorite = (memory.favorites || []).includes(selectedUser.name);
                            const hasComments = (memory.comments || []).length > 0;

                            const getIcon = () => {
                                switch (memory.type) {
                                    case ITEM_TYPES.VIDEO:
                                        return <img src="/icono_de_videoAsset_6.png" alt="Video" className="w-full h-full object-contain" onError={(e) => e.target.src = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="128" height="128"%3E%3Crect fill="%23000"/%3E%3C/svg%3E'} />;
                                    case ITEM_TYPES.AUDIO:
                                        return <img src="/icono_de_audioAsset_9.png" alt="Audio" className="w-full h-full object-contain" onError={(e) => e.target.src = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="128" height="128"%3E%3Crect fill="%23000"/%3E%3C/svg%3E'} />;
                                    case ITEM_TYPES.NOTE:
                                        return <img src="/icono_de_cartaAsset_7.png" alt="Nota" className="w-full h-full object-contain" onError={(e) => e.target.src = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="128" height="128"%3E%3Crect fill="%23fff"/%3E%3C/svg%3E'} />;
                                    case ITEM_TYPES.DRAWING:
                                        return <img src="/icono_de_dibujoAsset_8.png" alt="Dibujo" className="w-full h-full object-contain" onError={(e) => e.target.src = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="128" height="128"%3E%3Crect fill="%23f90"/%3E%3C/svg%3E'} />;
                                    default:
                                        return null;
                                }
                            };

                            return (
                                <div
                                    key={memory.id}
                                    className="absolute cursor-pointer transition-all duration-300 hover:scale-110 hover:z-50 group"
                                    style={{
                                        left: `${pos.x}px`,
                                        top: `${pos.y}px`,
                                        transform: `translate(-50%, -50%) rotate(${pos.rotation}deg) scale(${pos.scale})`,
                                        zIndex: pos.zIndex,
                                    }}
                                    onClick={() => setSelectedItem(memory)}
                                >
                                    {memory.type === ITEM_TYPES.PHOTO ? (
                                        <div className="relative">
                                            <div className="bg-white p-2 shadow-2xl border-4 border-white">
                                                <img
                                                    src={memory.imageUrl || memory.photoUrl}
                                                    alt="Memory"
                                                    className="w-32 h-32 object-cover"
                                                    onError={(e) => {
                                                        e.target.src = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="128" height="128"%3E%3Crect width="128" height="128" fill="%23000"/%3E%3Ctext x="50%25" y="50%25" text-anchor="middle" dy=".3em" fill="%23fff" font-size="12"%3Efotografia%3C/text%3E%3C/svg%3E';
                                                    }}
                                                />
                                            </div>
                                            {/* Badges */}
                                            <div className="absolute -top-2 -right-2 flex flex-col gap-1">
                                                {isFavorite && (
                                                    <div className="bg-red-500 rounded-full p-1 shadow-lg">
                                                        <Heart size={16} className="text-white fill-white" />
                                                    </div>
                                                )}
                                                {hasComments && (
                                                    <div className="bg-blue-500 rounded-full p-1 shadow-lg">
                                                        <MessageCircle size={16} className="text-white" />
                                                    </div>
                                                )}
                                            </div>
                                            <div
                                                className={`absolute -bottom-2 -right-2 w-8 h-8 rounded-full shadow-lg border-2 border-white flex items-center justify-center text-white text-xs font-bold ${memory.uploadedBy === 'Angel'
                                                        ? 'bg-gradient-to-br from-cyan-400 to-blue-600'
                                                        : 'bg-gradient-to-br from-pink-400 to-fuchsia-600'
                                                    }`}
                                            >
                                                {memory.uploadedBy[0]}
                                            </div>
                                        </div>
                                    ) : (
                                        <div className="relative w-32 h-32 flex items-center justify-center">
                                            {getIcon()}
                                            {/* Badges */}
                                            <div className="absolute -top-2 -right-2 flex flex-col gap-1">
                                                {isFavorite && (
                                                    <div className="bg-red-500 rounded-full p-1 shadow-lg">
                                                        <Heart size={16} className="text-white fill-white" />
                                                    </div>
                                                )}
                                                {hasComments && (
                                                    <div className="bg-blue-500 rounded-full p-1 shadow-lg">
                                                        <MessageCircle size={16} className="text-white" />
                                                    </div>
                                                )}
                                            </div>
                                            <div
                                                className={`absolute -bottom-2 -right-2 w-8 h-8 rounded-full shadow-lg border-2 border-white flex items-center justify-center text-white text-xs font-bold ${memory.uploadedBy === 'Angel'
                                                        ? 'bg-gradient-to-br from-cyan-400 to-blue-600'
                                                        : 'bg-gradient-to-br from-pink-400 to-fuchsia-600'
                                                    }`}
                                            >
                                                {memory.uploadedBy[0]}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>

                    <div className="absolute bottom-8 text-center w-full">
                        <p className="text-2xl font-bold text-rose-900 mb-1" style={{ fontFamily: 'Georgia, serif' }}>
                            EVERY LOVE STORY
                        </p>
                        <p className="text-sm text-rose-700">
                            IS BEAUTIFUL, BUT OURS IS MY FAVORITE
                        </p>
                    </div>
                </div>

                {/* Barra inferior */}
                <div className="fixed bottom-8 left-1/2 transform -translate-x-1/2 z-20 flex gap-4 items-center">
                    <button
                        onClick={() => setShowAddModal(true)}
                        className="bg-white rounded-full px-8 py-4 shadow-2xl hover:shadow-3xl transition-all flex items-center gap-3"
                    >
                        <Plus size={20} />
                        <span className="font-medium">Escribir nota...</span>
                    </button>

                    <button
                        onClick={() => {
                            setNewItemType(ITEM_TYPES.PHOTO);
                            setShowAddModal(true);
                        }}
                        className="bg-white rounded-full p-4 shadow-2xl hover:shadow-3xl transition-all"
                    >
                        <Upload size={24} />
                    </button>

                    <button
                        onClick={() => setShowDrawingCanvas(true)}
                        className="bg-white rounded-full p-4 shadow-2xl hover:shadow-3xl transition-all"
                    >
                        <img src="/icono_de_dibujoAsset_8.png" alt="Dibujar" className="w-6 h-6" onError={(e) => e.target.innerHTML = '🎨'} />
                    </button>
                </div>

                {/* Modal para Agregar */}
                {showAddModal && (
                    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
                        <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full p-6 relative max-h-[90vh] overflow-y-auto">
                            <button
                                onClick={() => setShowAddModal(false)}
                                className="absolute top-4 right-4 text-gray-500 hover:text-gray-700"
                            >
                                <X size={24} />
                            </button>

                            <h2 className="text-2xl font-bold text-gray-800 mb-6">+ nota nueva</h2>

                            <div className="grid grid-cols-5 gap-3 mb-6">
                                {Object.entries({
                                    [ITEM_TYPES.PHOTO]: { icon: '📸', label: 'Foto' },
                                    [ITEM_TYPES.VIDEO]: { icon: '🎬', label: 'Video' },
                                    [ITEM_TYPES.AUDIO]: { icon: '🎵', label: 'Audio' },
                                    [ITEM_TYPES.NOTE]: { icon: '💌', label: 'Nota' },
                                    [ITEM_TYPES.DRAWING]: { icon: '🎨', label: 'Dibujo' }
                                }).map(([type, data]) => (
                                    <button
                                        key={type}
                                        onClick={() => type === ITEM_TYPES.DRAWING ? (setShowAddModal(false), setShowDrawingCanvas(true)) : setNewItemType(type)}
                                        className={`flex flex-col items-center gap-2 p-4 rounded-lg border-2 transition-all ${newItemType === type
                                                ? 'border-pink-500 bg-pink-50'
                                                : 'border-gray-300 hover:border-pink-300'
                                            }`}
                                    >
                                        <div className="text-3xl">{data.icon}</div>
                                        <span className="text-xs">{data.label}</span>
                                    </button>
                                ))}
                            </div>

                            {newItemType === ITEM_TYPES.NOTE ? (
                                <div>
                                    <div className="flex justify-between items-center mb-2">
                                        <label className="block text-sm font-medium text-gray-700">
                                            Tu mensaje
                                        </label>
                                        <span className={`text-sm ${noteText.length > MAX_NOTE_LENGTH ? 'text-red-600 font-bold' : 'text-gray-500'}`}>
                                            {noteText.length} / {MAX_NOTE_LENGTH}
                                        </span>
                                    </div>
                                    <div className="bg-gradient-to-br from-amber-50 to-white p-6 rounded-lg border-2 border-amber-200">
                                        <textarea
                                            value={noteText}
                                            onChange={(e) => {
                                                if (e.target.value.length <= MAX_NOTE_LENGTH) {
                                                    setNoteText(e.target.value);
                                                }
                                            }}
                                            placeholder="Escribe aquí tu mensaje..."
                                            rows="12"
                                            className="w-full bg-transparent border-0 focus:outline-none resize-none"
                                            style={{
                                                backgroundImage: 'repeating-linear-gradient(transparent, transparent 2.4rem, #d1d5db 2.4rem, #d1d5db 2.5rem)',
                                                lineHeight: '2.5rem',
                                                fontFamily: "'Brush Script MT', cursive, Georgia, serif",
                                                fontSize: '1.1rem'
                                            }}
                                        />
                                    </div>
                                </div>
                            ) : (
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-2">
                                        URL del {newItemType.toLowerCase()}
                                    </label>
                                    <input
                                        type="url"
                                        value={fileUrl}
                                        onChange={(e) => setFileUrl(e.target.value)}
                                        placeholder={`https://ejemplo.com/archivo.${newItemType === ITEM_TYPES.VIDEO ? 'mp4' : newItemType === ITEM_TYPES.AUDIO ? 'mp3' : 'jpg'}`}
                                        className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:border-pink-500 focus:outline-none"
                                    />
                                </div>
                            )}

                            <button
                                onClick={addMemory}
                                disabled={
                                    (newItemType === ITEM_TYPES.NOTE && noteText.trim().length === 0) ||
                                    (newItemType !== ITEM_TYPES.NOTE && fileUrl.trim().length === 0)
                                }
                                className="w-full mt-6 bg-gradient-to-r from-pink-500 to-fuchsia-500 hover:from-pink-600 hover:to-fuchsia-600 disabled:from-gray-300 disabled:to-gray-400 disabled:cursor-not-allowed text-white font-medium py-3 rounded-lg transition-all"
                            >
                                Agregar a Nuestra Historia
                            </button>
                        </div>
                    </div>
                )}

                {/* Modal de Visualización CON NUEVAS CARACTERÍSTICAS */}
                {selectedItem && (
                    <div
                        className="fixed inset-0 z-50 flex items-center justify-center p-4"
                        style={{ backdropFilter: 'blur(10px) brightness(0.7)' }}
                        onClick={() => {
                            setSelectedItem(null);
                            setIsPlaying(false);
                            setShowComments(false);
                        }}
                    >
                        <div
                            className="relative rounded-2xl shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-y-auto"
                            onClick={(e) => e.stopPropagation()}
                        >
                            {/* Barra de acciones */}
                            <div className="absolute top-4 right-4 z-20 flex gap-2">
                                <button
                                    onClick={() => toggleFavorite(selectedItem.id)}
                                    className={`p-3 rounded-full shadow-lg transition-all ${(selectedItem.favorites || []).includes(selectedUser.name)
                                            ? 'bg-red-500 text-white'
                                            : 'bg-white text-gray-700 hover:bg-red-50'
                                        }`}
                                    title="Favorito"
                                >
                                    <Heart size={20} className={(selectedItem.favorites || []).includes(selectedUser.name) ? 'fill-white' : ''} />
                                </button>

                                <button
                                    onClick={() => downloadContent(selectedItem)}
                                    className="bg-white p-3 rounded-full shadow-lg hover:bg-gray-100"
                                    title="Descargar"
                                >
                                    <Download size={20} />
                                </button>

                                <button
                                    onClick={() => setShowComments(!showComments)}
                                    className="bg-white p-3 rounded-full shadow-lg hover:bg-gray-100 relative"
                                    title="Comentarios"
                                >
                                    <MessageCircle size={20} />
                                    {(selectedItem.comments || []).length > 0 && (
                                        <div className="absolute -top-1 -right-1 bg-blue-500 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center">
                                            {selectedItem.comments.length}
                                        </div>
                                    )}
                                </button>

                                {selectedItem.uploadedBy === selectedUser.name && (
                                    <button
                                        onClick={() => deleteMemory(selectedItem.id)}
                                        className="bg-red-500 text-white p-3 rounded-full shadow-lg hover:bg-red-600"
                                        title="Eliminar"
                                    >
                                        <Trash2 size={20} />
                                    </button>
                                )}

                                <button
                                    onClick={() => {
                                        setSelectedItem(null);
                                        setIsPlaying(false);
                                        setShowComments(false);
                                    }}
                                    className="bg-rose-500 hover:bg-rose-600 text-white p-3 rounded-full shadow-lg"
                                >
                                    <X size={20} />
                                </button>
                            </div>

                            {/* Contenido según tipo */}
                            {selectedItem.type === ITEM_TYPES.NOTE && (
                                <div className="bg-gradient-to-br from-amber-50 to-amber-100 p-12 border-8 border-amber-200">
                                    <div className="text-center mb-6">
                                        <h3 className="text-2xl font-bold text-amber-900">Una Carta para Ti</h3>
                                    </div>
                                    <div
                                        className="text-lg leading-relaxed text-amber-900 whitespace-pre-wrap"
                                        style={{
                                            fontFamily: "'Brush Script MT', cursive, Georgia, serif",
                                            textAlign: 'justify'
                                        }}
                                    >
                                        {selectedItem.textContent}
                                    </div>
                                    <div className="mt-8 pt-6 border-t-2 border-amber-300 flex items-center justify-between">
                                        <span className="text-sm text-amber-700 italic">
                                            {new Date(selectedItem.timestamp).toLocaleDateString('es-ES', {
                                                year: 'numeric',
                                                month: 'long',
                                                day: 'numeric'
                                            })}
                                        </span>
                                        {selectedItem.uploadedBy && (
                                            <div className="flex items-center gap-2">
                                                <span className="text-sm text-amber-700">Escrito por</span>
                                                <span className="text-sm font-medium text-amber-800">{selectedItem.uploadedBy}</span>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}

                            {selectedItem.type === ITEM_TYPES.PHOTO && (
                                <div className="bg-white p-4">
                                    <img
                                        src={selectedItem.imageUrl || selectedItem.photoUrl}
                                        alt="Foto"
                                        className="w-full h-auto max-h-[70vh] object-contain"
                                    />
                                    {selectedItem.uploadedBy && (
                                        <div className="mt-4 pt-4 border-t-2 border-gray-200 flex items-center justify-center gap-2">
                                            <span className="text-sm text-gray-600">Subido por</span>
                                            <span className="text-sm font-medium text-gray-800">{selectedItem.uploadedBy}</span>
                                        </div>
                                    )}
                                </div>
                            )}

                            {selectedItem.type === ITEM_TYPES.VIDEO && (
                                <div className="bg-black p-4">
                                    <video
                                        src={selectedItem.videoUrl}
                                        controls
                                        className="w-full h-auto max-h-[70vh]"
                                    >
                                        Tu navegador no soporta video.
                                    </video>
                                </div>
                            )}

                            {selectedItem.type === ITEM_TYPES.AUDIO && (
                                <div className="bg-gradient-to-br from-slate-800 to-slate-900 p-12">
                                    <div className="text-center mb-8">
                                        <h3 className="text-2xl font-bold text-white mb-4">
                                            AUDIO {selectedItem.uploadedBy?.toUpperCase()}
                                        </h3>
                                    </div>
                                    <audio
                                        ref={audioRef}
                                        src={selectedItem.audioUrl}
                                        className="w-full mb-4"
                                        controls
                                    />
                                    <div className="text-center">
                                        <button
                                            onClick={() => {
                                                if (audioRef.current) {
                                                    if (isPlaying) {
                                                        audioRef.current.pause();
                                                    } else {
                                                        audioRef.current.play();
                                                    }
                                                    setIsPlaying(!isPlaying);
                                                }
                                            }}
                                            className="bg-white hover:bg-gray-100 text-slate-800 rounded-full p-6 shadow-xl"
                                        >
                                            {isPlaying ? <Pause size={32} /> : <Play size={32} />}
                                        </button>
                                    </div>
                                </div>
                            )}

                            {selectedItem.type === ITEM_TYPES.DRAWING && (
                                <div className="bg-white p-4">
                                    <img
                                        src={selectedItem.drawingUrl}
                                        alt="Dibujo"
                                        className="w-full h-auto max-h-[70vh] object-contain border-4 border-orange-300 rounded-lg"
                                    />
                                    {selectedItem.uploadedBy && (
                                        <div className="mt-4 pt-4 border-t-2 border-gray-200 flex items-center justify-center gap-2">
                                            <span className="text-sm text-gray-600">Dibujado por</span>
                                            <span className="text-sm font-medium text-gray-800">{selectedItem.uploadedBy}</span>
                                        </div>
                                    )}
                                </div>
                            )}

                            {/* Sección de Comentarios */}
                            {showComments && (
                                <div className="bg-white border-t-2 border-gray-200 p-6">
                                    <h4 className="font-bold text-lg mb-4 flex items-center gap-2">
                                        <MessageCircle size={20} />
                                        Comentarios ({(selectedItem.comments || []).length})
                                    </h4>

                                    <div className="space-y-3 mb-4 max-h-60 overflow-y-auto">
                                        {(selectedItem.comments || []).map((comment, idx) => (
                                            <div key={idx} className="bg-gray-50 rounded-lg p-3">
                                                <div className="flex items-center gap-2 mb-1">
                                                    <div className={`w-6 h-6 rounded-full bg-gradient-to-br ${comment.user === 'Angel'
                                                            ? 'from-cyan-400 to-blue-600'
                                                            : 'from-pink-400 to-fuchsia-600'
                                                        } flex items-center justify-center text-white text-xs font-bold`}>
                                                        {comment.user[0]}
                                                    </div>
                                                    <span className="font-medium text-sm">{comment.user}</span>
                                                    <span className="text-xs text-gray-500 ml-auto">
                                                        {new Date(comment.timestamp).toLocaleDateString('es-ES')}
                                                    </span>
                                                </div>
                                                <p className="text-sm text-gray-700 ml-8">{comment.text}</p>
                                            </div>
                                        ))}
                                    </div>

                                    <div className="flex gap-2">
                                        <input
                                            type="text"
                                            value={newComment}
                                            onChange={(e) => setNewComment(e.target.value)}
                                            onKeyPress={(e) => e.key === 'Enter' && addComment(selectedItem.id)}
                                            placeholder="Escribe un comentario..."
                                            className="flex-1 px-4 py-2 border-2 border-gray-300 rounded-lg focus:border-pink-500 focus:outline-none"
                                        />
                                        <button
                                            onClick={() => addComment(selectedItem.id)}
                                            disabled={!newComment.trim()}
                                            className="px-6 py-2 bg-gradient-to-r from-pink-500 to-fuchsia-500 text-white rounded-lg hover:from-pink-600 hover:to-fuchsia-600 disabled:from-gray-300 disabled:to-gray-400"
                                        >
                                            Enviar
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {/* Canvas de Dibujo */}
                {showDrawingCanvas && (
                    <DrawingCanvas
                        onSave={handleDrawingSave}
                        onClose={() => setShowDrawingCanvas(false)}
                    />
                )}

                {/* Toast */}
                {showToast && (
                    <div className="fixed bottom-32 left-1/2 transform -translate-x-1/2 z-50">
                        <div className="bg-gradient-to-r from-green-500 to-emerald-500 text-white px-8 py-4 rounded-full shadow-2xl flex items-center gap-3 animate-bounce">
                            <div className="w-3 h-3 bg-white rounded-full animate-pulse"></div>
                            <span className="font-medium">{toastMessage}</span>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
