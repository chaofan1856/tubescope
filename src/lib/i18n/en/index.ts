// 英文词典：键为中文原文。按文件分组，合并导出
import core from './core';
import p1 from './p1';
import p2 from './p2';
import p3 from './p3';
import p4 from './p4';
import p5 from './p5';
import p6 from './p6';
import p7 from './p7';
import p8 from './p8';

const en: Record<string, string> = { ...core, ...p1, ...p2, ...p3, ...p4, ...p5, ...p6, ...p7, ...p8 };
export default en;
