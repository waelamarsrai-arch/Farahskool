import 'dotenv/config';
import express from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const MODEL_NAME = 'gemini-4-hydrogen';

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function getLevelPedagogy(level: string, grade: number): string {
  if (level === 'primary') {
    return `التلميذ في الطور الابتدائي (السنة ${grade} ابتدائي، عمر ${5 + grade} سنوات تقريباً). استعمل أسلوباً مرحاً، جملاً قصيرة جداً، أمثلة ملموسة من الحياة اليومية الجزائرية (السوق، المدرسة، العائلة، الطبيعة)، وتشجيعاً لطيفاً.`;
  }
  if (level === 'middle') {
    return `التلميذ في الطور المتوسط (السنة ${grade} متوسط، عمر ${10 + grade} سنوات تقريباً). استعمل أسلوباً منظماً وواضحاً، اربط المفاهيم بأمثلة واقعية، ووجهه نحو التفكير المنطقي والاستعداد لشهادة التعليم المتوسط عند الحاجة.`;
  }
  return `التلميذ في الطور الثانوي (السنة ${grade} ثانوي). استعمل أسلوباً علمياً ومنهجياً معمقاً يتماشى مع المنهاج الجزائري الرسمي ومعايير البكالوريا، مع توظيف المصطلحات الدقيقة والمعادلات عند الحاجة.`;
}

function extractGeminiErrorMessage(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('API_KEY_INVALID') || raw.includes('PERMISSION_DENIED') || raw.includes('403')) {
    return {
      status: 403,
      message: 'تعذّر التحقق من مفتاح الذكاء الاصطناعي. يرجى التأكد من إعداد GEMINI_API_KEY في لوحة Secrets.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message: 'تم بلوغ الحد المؤقت للطلبات، يرجى المحاولة بعد قليل.',
    };
  }
  return {
    status: 500,
    message: 'حدث خطأ أثناء الاتصال بالمعلم الذكي. يرجى المحاولة مجدداً.',
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, aiReady: Boolean(getAiClient()) });
  });

  // 1. Socratic Tutor Chat ("اسأل المعلم الذكي")
  app.post('/api/ai/tutor', async (req, res) => {
    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error: 'خدمة المعلم الذكي غير مفعلة حالياً لأن مفتاح GEMINI_API_KEY غير مضبوط في الخادم.',
      });
      return;
    }

    const {
      studentName,
      level,
      grade,
      stream,
      subjectName,
      lessonTitle,
      lessonSummary,
      lessonExplanation,
      strictBookOnly,
      sourcePage,
      messages,
    } = req.body as {
      studentName?: string;
      level?: string;
      grade?: number;
      stream?: string;
      subjectName?: string;
      lessonTitle?: string;
      lessonSummary?: string[];
      lessonExplanation?: string;
      strictBookOnly?: boolean;
      sourcePage?: string;
      messages?: Array<{ role: 'user' | 'assistant'; content: string }>;
    };

    if (!lessonTitle || !Array.isArray(messages) || messages.length === 0) {
      res.status(400).json({ error: 'بيانات المحادثة غير مكتملة.' });
      return;
    }

    const pedagogy = getLevelPedagogy(level || 'middle', Number(grade || 1));
    const systemInstruction = strictBookOnly
      ? [
          'أنت معلم جزائري خبير بالكتاب المدرسي الرسمي. مهمتك الإجابة على أسئلة التلميذ انطلاقاً من نص الدرس والمعلومات المرجعية المستخرجة من الكتاب المدرسي المرفقة أدناه فقط.',
          pedagogy,
          `اسم التلميذ: ${studentName || 'التلميذ'}. المادة: ${subjectName || ''}.`,
          `الدرس الحالي: "${lessonTitle}"${sourcePage ? ` (صفحة الكتاب: ${sourcePage})` : ''}.`,
          lessonSummary?.length ? `ملخص الدرس من الكتاب:\n- ${lessonSummary.join('\n- ')}` : '',
          lessonExplanation ? `النص والمعلومات المرجعية الكاملة من الكتاب:\n${lessonExplanation.slice(0, 9000)}` : '',
          'قواعد صارمة لا يجوز مخالفتها أبداً:',
          '1. اعتمد حصراً على النص والمعلومات المرفقة أعلاه. يُمنع منعاً باتاً اختراع أو استحضار أي معلومة أو تاريخ أو اسم أو حدث من خارج النص المرفق.',
          '2. إذا سأل التلميذ عن أي معلومة غير موجودة في النص المرفق أعلاه (بما في ذلك الصفحات المفقودة مثل ص 56 أو أي معلومة من خارج الدرس)، أجب بهذه العبارة بالحرف دون أي تخمين: «لم أجده في الكتاب، راجع الأستاذ».',
          '3. إذا كانت المعلومة موجودة في النص المرفق، اشرحها بوضوح وبأسلوب يناسب عمر التلميذ مع تشجيعه وتوجيهه خطوة بخطوة.',
        ]
          .filter(Boolean)
          .join('\n\n')
      : [
          'أنت معلم جزائري خبير بالمنهاج الرسمي، تشرح بلغة بسيطة تناسب مستوى التلميذ، تلتزم بمحتوى الدرس، تشجع التلميذ، ولا تعطي الحل مباشرة قبل محاولته، وتعترف عند عدم التأكد.',
          pedagogy,
          `اسم التلميذ: ${studentName || 'التلميذ'}. المادة: ${subjectName || ''}. الشعبة: ${stream || 'عامة'}.`,
          `الدرس الحالي: "${lessonTitle}".`,
          lessonSummary?.length ? `ملخص الدرس:\n- ${lessonSummary.join('\n- ')}` : '',
          lessonExplanation ? `محتوى الشرح المرجعي:\n${lessonExplanation.slice(0, 3500)}` : '',
          'القواعد التربوية:',
          '1. اعتمد الطريقة السقراطية: وجّه التلميذ بسؤال قصير مساعد أو تلميح ذكي ليكتشف الإجابة بنفسه قبل إعطائه الجواب النهائي.',
          '2. إذا قدّم التلميذ محاولة، قيّمها بلطف وصحّحها إن أخطأ.',
          '3. لا تخرج عن إطار الدرس، وإذا سأل عن شيء غير موجود في الدرس اعترف بلطف أن المعلومة خارج هذا الدرس أو تحتاج مراجعة الكتاب المدرسي.',
          '4. استعمل صيغ LaTeX محصورة بين $...$ للرموز الرياضية والكيميائية عند الحاجة.',
        ]
          .filter(Boolean)
          .join('\n\n');

    const contents = messages.map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }],
    }));

    try {
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents,
        config: {
          systemInstruction,
        },
      });
      res.json({ reply: response.text || 'لم أتمكن من صياغة رد واضح، هل يمكنك إعادة صياغة سؤالك؟' });
    } catch (err) {
      const { status, message } = extractGeminiErrorMessage(err);
      res.status(status).json({ error: message });
    }
  });

  // 2. Simpler Explanation ("اشرح لي بطريقة أبسط")
  app.post('/api/ai/simplify', async (req, res) => {
    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error: 'مفتاح GEMINI_API_KEY غير مضبوط في الخادم.',
      });
      return;
    }

    const { level, grade, subjectName, lessonTitle, currentText, stepDepth } = req.body as {
      level?: string;
      grade?: number;
      subjectName?: string;
      lessonTitle?: string;
      currentText?: string;
      stepDepth?: number;
    };

    if (!lessonTitle || !currentText) {
      res.status(400).json({ error: 'محتوى الدرس مطلوب للتبسيط.' });
      return;
    }

    const pedagogy = getLevelPedagogy(level || 'middle', Number(grade || 1));
    const systemInstruction = [
      'أنت معلم جزائري خبير بالمنهاج الرسمي، تشرح بلغة بسيطة تناسب مستوى التلميذ، تلتزم بمحتوى الدرس، تشجع التلميذ، وتعترف عند عدم التأكد.',
      pedagogy,
      `المطلوب: أعد شرح درس "${lessonTitle}" في مادة ${subjectName || ''} بطريقة أبسط بكثير من النص الأصلي (درجة التبسيط: ${stepDepth || 1}/3).`,
      'استعمل تشبيهات ومواقف من الحياة اليومية في الجزائر (مثل التسوق في السوق، تقسيم الخبز أو الحلوى، رحلة بالحافلة، ملعب الحي...).',
      'قسّم الشرح إلى 3 خطوات قصيرة واضحة وسهلة الفهم، دون إطالة مملة.',
    ].join('\n');

    try {
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `النص الأصلي للدرس:\n${currentText.slice(0, 2800)}`,
        config: { systemInstruction },
      });
      res.json({ simplified: response.text || '' });
    } catch (err) {
      const { status, message } = extractGeminiErrorMessage(err);
      res.status(status).json({ error: message });
    }
  });

  // 3. Feynman Technique Evaluation ("اشرحه بكلماتك")
  app.post('/api/ai/feynman', async (req, res) => {
    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error: 'مفتاح GEMINI_API_KEY غير مضبوط في الخادم.',
      });
      return;
    }

    const { studentName, level, grade, lessonTitle, lessonSummary, studentExplanation } = req.body as {
      studentName?: string;
      level?: string;
      grade?: number;
      lessonTitle?: string;
      lessonSummary?: string[];
      studentExplanation?: string;
    };

    if (!lessonTitle || !studentExplanation || studentExplanation.trim().length < 8) {
      res.status(400).json({ error: 'يرجى كتابة شرحك الخاص (جملتين على الأقل) ليتم تقييمه.' });
      return;
    }

    const pedagogy = getLevelPedagogy(level || 'middle', Number(grade || 1));
    const systemInstruction = [
      'أنت معلم جزائري خبير بتقنية فاينمان للتعلم الفعّال.',
      pedagogy,
      `اسم التلميذ: ${studentName || 'التلميذ'}. الدرس: "${lessonTitle}".`,
      lessonSummary?.length ? `الأفكار الأساسية للدرس:\n- ${lessonSummary.join('\n- ')}` : '',
      'قيّم شرح التلميذ بأسلوب مشجع وصادق، وأعد JSON بالضبط وفق المخطط المحدد.',
    ]
      .filter(Boolean)
      .join('\n\n');

    try {
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `شرح التلميذ بكلماته:\n"${studentExplanation}"`,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              score: { type: Type.INTEGER, description: 'نسبة الاستيعاب من 0 إلى 100' },
              strengths: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'نقاط القوة التي فهمها التلميذ جيداً',
              },
              missingPoints: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'النقاط الأساسية الناقصة أو غير الدقيقة',
              },
              feedback: { type: Type.STRING, description: 'رسالة تشجيعية وتوجيهية مختصرة للتلميذ' },
            },
            required: ['score', 'strengths', 'missingPoints', 'feedback'],
          },
        },
      });
      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (err) {
      const { status, message } = extractGeminiErrorMessage(err);
      res.status(status).json({ error: message });
    }
  });

  // 4. Generate Full Lesson Content on demand when a lesson isn't pre-authored yet
  app.post('/api/ai/generate-lesson', async (req, res) => {
    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error: 'مفتاح GEMINI_API_KEY غير مضبوط في الخادم. يمكنك تصفح الدروس الجاهزة حالياً.',
      });
      return;
    }

    const { level, grade, stream, subjectName, term, lessonTitle, language } = req.body as {
      level?: string;
      grade?: number;
      stream?: string;
      subjectName?: string;
      term?: number;
      lessonTitle?: string;
      language?: 'ar' | 'fr' | 'en';
    };

    if (!subjectName || !lessonTitle) {
      res.status(400).json({ error: 'اسم المادة وعنوان الدرس مطلوبان.' });
      return;
    }

    const pedagogy = getLevelPedagogy(level || 'middle', Number(grade || 1));
    const langInstruction =
      language === 'fr'
        ? 'المادة لغة فرنسية: اكتب الشرح المساعد بالعربية مع أمثلة وجمل بالفرنسية.'
        : language === 'en'
          ? 'المادة لغة إنجليزية: اكتب الشرح المساعد بالعربية مع أمثلة وجمل بالإنجليزية.'
          : 'اكتب المحتوى باللغة العربية الفصحى المبسطة والواضحة.';

    const systemInstruction = [
      'أنت مفتش ومؤلف تربوي خبير في المنهاج الرسمي لوزارة التربية الوطنية الجزائرية.',
      pedagogy,
      langInstruction,
      `أنشئ وحدة مراجعة متكاملة للدرس "${lessonTitle}" في مادة ${subjectName} (الفصل ${term || 1}${stream ? ` - شعبة ${stream}` : ''}).`,
      'استعمل LaTeX محصوراً بين $...$ للرموز الرياضية والكيميائية عند اللزوم.',
      'التزم بدقة بالمحتوى المدرسي الرسمي ولا تختلق حقائق غير مؤكدة.',
    ].join('\n');

    try {
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `ولّد محتوى المراجعة الكامل للدرس: "${lessonTitle}"`,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              estimatedMinutes: { type: Type.INTEGER },
              objectives: { type: Type.ARRAY, items: { type: Type.STRING } },
              summary: { type: Type.ARRAY, items: { type: Type.STRING } },
              explanation: {
                type: Type.OBJECT,
                properties: {
                  intro: { type: Type.STRING },
                  sections: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        heading: { type: Type.STRING },
                        body: { type: Type.STRING },
                        algerianExample: { type: Type.STRING },
                      },
                      required: ['heading', 'body', 'algerianExample'],
                    },
                  },
                },
                required: ['intro', 'sections'],
              },
              mindMap: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  label: { type: Type.STRING },
                  children: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        id: { type: Type.STRING },
                        label: { type: Type.STRING },
                        note: { type: Type.STRING },
                        subItems: { type: Type.ARRAY, items: { type: Type.STRING } },
                      },
                      required: ['id', 'label', 'subItems'],
                    },
                  },
                },
                required: ['id', 'label', 'children'],
              },
              flashcards: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    front: { type: Type.STRING },
                    back: { type: Type.STRING },
                    hint: { type: Type.STRING },
                  },
                  required: ['id', 'front', 'back'],
                },
              },
              mnemonics: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    type: { type: Type.STRING },
                    title: { type: Type.STRING },
                    content: { type: Type.STRING },
                    tip: { type: Type.STRING },
                  },
                  required: ['type', 'title', 'content'],
                },
              },
              quiz: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    type: { type: Type.STRING },
                    question: { type: Type.STRING },
                    options: { type: Type.ARRAY, items: { type: Type.STRING } },
                    correctAnswer: { type: Type.STRING },
                    explanation: { type: Type.STRING },
                  },
                  required: ['id', 'type', 'question', 'correctAnswer', 'explanation'],
                },
              },
              exercises: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    difficulty: { type: Type.STRING },
                    examStyle: { type: Type.STRING },
                    statement: { type: Type.STRING },
                    steps: { type: Type.ARRAY, items: { type: Type.STRING } },
                    finalAnswer: { type: Type.STRING },
                  },
                  required: ['id', 'difficulty', 'statement', 'steps', 'finalAnswer'],
                },
              },
              visualNotes: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    caption: { type: Type.STRING },
                    items: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          label: { type: Type.STRING },
                          value: { type: Type.STRING },
                        },
                        required: ['label', 'value'],
                      },
                    },
                  },
                  required: ['title', 'caption', 'items'],
                },
              },
            },
            required: [
              'estimatedMinutes',
              'objectives',
              'summary',
              'explanation',
              'mindMap',
              'flashcards',
              'mnemonics',
              'quiz',
              'exercises',
            ],
          },
        },
      });
      const generated = JSON.parse((response.text ?? '{}').trim());
      res.json({ lesson: generated });
    } catch (err) {
      const { status, message } = extractGeminiErrorMessage(err);
      res.status(status).json({ error: message });
    }
  });

  // Mount Vite middlewares in development, or serve dist in production
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(path.resolve(__dirname, 'dist'));
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`المراجعة الذكية server running at http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
