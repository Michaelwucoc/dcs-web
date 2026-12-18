'use client';
import { useRef, useEffect, useState, useCallback } from 'react';
import { toFLT } from '@/lib/datetime'
import { isHoliday } from "chinese-days";

const fontSize = 40;
const sideFontSize = 32
const baselineOffset = 0.86;
const width = fontSize*15.2
const height = fontSize+sideFontSize*2
const buttonWidth = (width - 0.6*sideFontSize) / 8;

export default function DatetimeSelect({
    onChange,
    defaultValue
}: { 
    onChange?: (date: Date) => void
    defaultValue?: number
}) {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const [value, setValue] = useState<number>(() => defaultValue ?? Date.now());

    const updateFromEvent = (clientX: number, clientY: number) => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const rect = canvas.getBoundingClientRect();
        const x = (clientX - rect.left) * (canvas.width / rect.width);
        const y = (clientY - rect.top) * (canvas.height / rect.height);
        const isPlus = y < height / 2;
        const col = Math.floor((x - 0.6*sideFontSize) / buttonWidth);
        let delta = 0;
        if (col >= 0 && col < 8) {
            delta = (isPlus ? 1 : -1) * [2592000000, 604800000, 86400000, 21600000, 3600000, 900000, 300000, 60000][col];
        }
        if (delta !== 0) {
            const newValue = value + delta;
            setValue(newValue);
            onChange?.(new Date(newValue));
        }
    };
    const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
        updateFromEvent(e.clientX, e.clientY);
    };

    useEffect(() => {
        const ctx = canvasRef.current?.getContext('2d');
        const style = getComputedStyle(canvasRef.current!);
        const datetime = toFLT(value);
        if (ctx) {
            ctx.font = `bold ${fontSize}px ${style.fontFamily}`
            ctx.textBaseline = 'alphabetic';
            ctx.textAlign = 'left';
            ctx.fillStyle = '#fff';
            ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);

            ctx.fillStyle = '#78c';
            const mainY = sideFontSize+fontSize*baselineOffset;
            ctx.fillText(datetime.year.toString().padStart(4, '0'), 0, mainY);
            ctx.fillText(datetime.month.toString().padStart(2, '\u2007'), fontSize*3.4, mainY);
            ctx.fillText(datetime.day.toString().padStart(2, '\u2007'), fontSize*5.6, mainY);
            ctx.fillText(datetime.hour.toString().padStart(2, '0'), fontSize*10.8, mainY);
            ctx.fillText(datetime.minute.toString().padStart(2, '0'), fontSize*13.0, mainY);

            ctx.font = `normal ${fontSize}px ${style.fontFamily}`
            ctx.fillStyle = '#444';
            ctx.fillText('年', fontSize*2.4, mainY);
            ctx.fillText('月', fontSize*4.6, mainY);
            ctx.fillText('日', fontSize*6.8, mainY);
            ctx.fillText('时', fontSize*12.0, mainY);
            ctx.fillText('分', fontSize*14.2, mainY);

            ctx.font = `bold ${fontSize}px ${style.fontFamily}`
            ctx.textAlign = 'center';
            ctx.fillStyle = isHoliday(value) ? '#090' : '#78c';
            ctx.fillText('<' + ['日', '一', '二', '三', '四', '五', '六'][(new Date(value - 14400000)).getDay()] + '>', fontSize*9.3, mainY);

            ctx.font = `normal ${sideFontSize}px ${style.fontFamily}`;
            ctx.fillStyle = '#9ae';
            ctx.fillRect(0, 0, sideFontSize*0.6, sideFontSize);
            ctx.fillStyle = '#56a';
            ctx.fillRect(0, fontSize+sideFontSize, sideFontSize*0.6, sideFontSize);
            ctx.fillStyle = '#fff';
            ctx.textAlign = 'left';
            ctx.fillText('+', 0, sideFontSize*baselineOffset);
            ctx.fillText('\u2212', 0, sideFontSize*(1+baselineOffset)+fontSize);
            ctx.textAlign = 'center';
            ['30d', '7d', '1d', '6h', '1h', '15m', '5m', '1m'].forEach((label, index) => {
                ctx.fillStyle = index % 2 === 0 ? '#56a' : '#9ae';
                ctx.fillRect(0.6*sideFontSize + buttonWidth * index, 0, buttonWidth, sideFontSize);
                ctx.fillStyle = index % 2 === 1 ? '#56a' : '#9ae';
                ctx.fillRect(0.6*sideFontSize + buttonWidth * index, fontSize+sideFontSize, buttonWidth, sideFontSize);
                ctx.fillStyle = '#fff'
                ctx.fillText(label, 0.6*sideFontSize + buttonWidth * (index + 0.5), sideFontSize*(1+baselineOffset)+fontSize);
                ctx.fillText(label, 0.6*sideFontSize + buttonWidth * (index + 0.5), sideFontSize*baselineOffset);
            });
        }
    }, [value]);
    return <canvas ref={canvasRef} width={width} height={height} style={{ maxWidth: '100%', height: 'auto' }} onClick={handleClick}></canvas>;
}
