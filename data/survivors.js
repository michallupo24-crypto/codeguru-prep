/* שורדי דוגמה. כולם מקוריים, נכתבו לאתר הזה. כולם נבדקו במנוע הרשמי (corewars8086), וזהים בייט-בייט ל-NASM. */
const SURVIVORS = [
{ id: "still", name: "still", title: "עומד במקום", level: 0, color: "#B9B4CC",
  what: "השורד הכי פשוט: קופץ לעצמו לנצח (EB FE). לא תוקף, ושורד רק כל עוד אף אחד לא פוגע בשני הבייטים שלו. מטרת תרגול טובה.",
  src: `; עומד במקום: קפיצה לאותה כתובת, שוב ושוב
start:
    jmp start` },
{ id: "bomber", name: "bomber", title: "מפציץ קדימה", level: 1, color: "#F07F9C",
  what: "כותב 0CCh בכל בייט רביעי, מסוף הקוד שלו והלאה. פצצה כל 3 סבבים. אחרי סיבוב שלם הוא פוגע בעצמו: ‏add bx, 4 הופך ל-add sp, 4 והוא נתקע.",
  src: `; מפציץ פשוט: כותב 0CCh כל 4 בתים
start:
    mov bx, ax          ; AX = הכתובת שבה נטענו
    add bx, finish - start ; מתחילים מיד אחרי הקוד שלנו
    mov al, 0CCh
again:
    mov [bx], al        ; פצצה
    add bx, 4
    jmp again
finish:` },
{ id: "safebomb", name: "safebomb", title: "מפציץ שלא פוגע בעצמו", level: 1, color: "#F4A974",
  what: "אותו רעיון עם stosw ובדיקת מרחק: כשהוא מגיע לקוד של עצמו, הוא מדלג. בטוח, אבל איטי: 7 פקודות לכל פצצה.",
  src: `; מפציץ עם stosw שמדלג על הקוד של עצמו
start:
    push cs
    pop es              ; ES = הזירה (בהתחלה ES מצביע לזיכרון המשותף של הצוות)
    mov bp, ax          ; BP = הכתובת שלנו
    mov di, ax
    add di, finish - start
    mov ax, 0CCCCh
again:
    mov bx, di
    sub bx, bp          ; כמה רחוק DI מתחילת הקוד שלנו
    cmp bx, finish - start
    jae ok              ; לא בתוך הקוד שלנו
    add di, finish - start
ok:
    stosw               ; [ES:DI] = AX, ‏DI += 2
    add di, 2           ; פצצה כל 4 בתים
    jmp again
finish:` },
{ id: "back", name: "back", title: "מפציץ לאחור", level: 2, color: "#F2B58A",
  what: "std הופך את הכיוון: stosw מוריד את DI. מפציץ מהקוד של עצמו כלפי מטה. מנצח כאן כמעט כל מי שמפציץ קדימה.",
  src: `; מפציץ לאחור: std הופך את הכיוון של stosw
start:
    push cs
    pop es
    mov di, ax
    sub di, 2           ; מתחילים מתחת לקוד שלנו
    std                 ; DI יורד אחרי כל stosw
    mov ax, 0CCCCh
again:
    stosw
    sub di, 2
    jmp again` },
{ id: "repbomb", name: "repbomb", title: "rep stosw", level: 2, color: "#E9A2B6",
  what: "rep stosw כותב מילה בכל תור, ו-IP עומד על אותם 2 בייטים (F3 AB) כל הזמן. מטרה קטנה ומהירות של 2 בייטים לתור. סופר מראש כמה מילים עד שחוזרים אליו.",
  src: `; מפציץ rep: כותב בלוקים של 0CCh עם rep stosw, ומדלג על עצמו
start:
    push cs
    pop es
    mov bp, ax
    mov ax, 0CCCCh
again:
    lea di, [bp + finish - start]   ; מתחילים מיד אחרי הקוד
    mov cx, (10000h - (finish - start)) / 2 - 1
    rep stosw                       ; מילה אחת בכל תור, עד שחוזרים כמעט אלינו
    jmp again
finish:` },
{ id: "heavyb", name: "heavyb", title: "שתי פצצות כבדות ואז rep", level: 2, color: "#C9A6F2",
  what: "משתמש ב-2 הפצצות הכבדות שיש לכל שורד בכל המשחקון (512 בייטים בשני תורות), ואז ממשיך עם rep stosw מאותו מקום. היתרון: התחלה עם 512 בייטים של ראש.",
  src: `; שתי פצצות כבדות בהתחלה, ואז מפציץ רגיל
start:
    push cs
    pop es
    mov bp, ax
    lea di, [bp + 200h]
    mov ax, 0CCCCh
    mov dx, ax
    int 86h                 ; 256 בייטים
    int 86h                 ; ועוד 256. אין יותר: 2 לכל המשחקון
    mov cx, (10000h - 400h) / 2
    rep stosw               ; ממשיכים מאותו מקום, מילה בכל תור
idle:
    jmp idle` },
{ id: "pusher", name: "pusher", title: "מפציץ מחסנית", level: 2, color: "#D99BC0",
  what: "משנה את SS לזירה, וכל push כותב 2 בייטים לאחור. 13 בייטים בלבד.",
  src: `; מפציץ מחסנית: SS = הזירה, ו-push כותב לאחור
start:
    push cs
    pop ss              ; SS = הזירה
    mov sp, ax          ; SP = הכתובת שלנו. push כותב מתחתינו, לכיוון כתובות נמוכות
    mov ax, 0CCCCh
again:
    push ax
    push ax
    push ax
    push ax
    jmp again` },
{ id: "farcall", name: "farcall", title: "call far שקופץ לעצמו", level: 4, color: "#A99BF5",
  what: "SS = הזירה, ו-call far קופץ חזרה לעצמו דרך כינוי של סגמנט (CS=0FCCh). כל תור דוחף 4 בייטים, ואחד מהם 0CCh. המצביע שמור בזיכרון המשותף, שאף יריב לא יכול להפציץ. זו הטכניקה של שורדי הגמר ב-2024. אחרי כ-16,000 תורות הוא מגיע לעצמו.",
  src: `; call far שקופץ לעצמו: לולאה של פקודה אחת, 4 בייטים בכל תור
start:
    mov bp, ax
    lea di, [bp + loop1 - start + 340h]   ; IP של loop1 עצמה, דרך הכינוי CS=0FCCh
    push es
    pop ds              ; DS = הזיכרון המשותף
    xor bx, bx
    mov [bx], di
    mov word [bx + 2], 0FCCh
    push cs
    pop ss              ; SS = הזירה
    mov sp, bp          ; מתחת לקוד שלנו, כלפי מטה
loop1:
    call far [bx]       ; דוחף CC 0F ואת IP, וקופץ... לעצמו` },
{ id: "mover", name: "mover", title: "שורד נע", level: 3, color: "#7DB4EA",
  what: "מעתיק את עצמו 700h קדימה עם rep movsw (מילה בכל תור) וקופץ להעתק. לבד הוא חלש: הוא לא תוקף, וההעתקה לוקחת זמן.",
  src: `; שורד נע: מעתיק את עצמו וקופץ להעתק
start:
    push cs
    pop es
    mov si, ax          ; מקור: הקוד שלנו
    mov di, ax
    add di, 700h        ; יעד: 700h בתים קדימה
    mov cx, (finish - start + 1) / 2
    rep movsw           ; מילה בכל תור: ההעתקה לוקחת כמה תורות
    add ax, 700h
    jmp ax              ; קופצים להעתק. שם AX כבר מעודכן
finish:` },
{ id: "hunter", name: "hunter", title: "צייד (פצצה חכמה אחת)", level: 4, color: "#8FD88A",
  what: "משתמש בפצצה החכמה היחידה שלו: מחפש את F3 A5 05 00 (הלולאה של mover) ומחליף ב-0CCh. מנצח את mover תוך כמה סבבים, ולא עושה כלום לאף אחד אחר.",
  src: `; צייד: פצצה חכמה אחת. מחפש את F3 A5 05 00 (הלולאה של mover) ומחליף ב-CC
start:
    push cs
    pop es              ; int 87h מחפש ב-ES: חייב להיות הזירה
    mov bp, ax
    lea di, [bp + finish - start]  ; מחפשים מאחרינו והלאה
    mov ax, 0A5F3h      ; AL=F3 AH=A5
    mov dx, 0005h       ; DL=05 DH=00
    mov bx, 0CCCCh
    mov cx, 0CCCCh
    int 87h             ; פעם אחת. לכל שורד יש פצצה חכמה אחת בכל המשחקון
idle:
    jmp idle
finish:` },
{ id: "healer", name: "healer", title: "משחזר את עצמו", level: 3, color: "#6FD1C4",
  what: "שומר עותק בזיכרון המשותף, ומעתיק אותו חזרה שוב ושוב. כיוון ש-rep מעתיק מילה בכל תור, השחזור איטי, ופגיעה בלולאה עצמה הורגת. לבד הוא חלש.",
  src: `; מרפא: שומר עותק של עצמו בזיכרון המשותף, ומשחזר את עצמו בכל סיבוב
start:
    mov bp, ax          ; הכתובת שלנו
    mov si, ax
    xor di, di          ; ES:0 = הזיכרון המשותף
    mov cx, (finish - start + 1) / 2
    rep movsw           ; גיבוי: מהזירה (DS:SI) לזיכרון המשותף (ES:DI)
    push es
    pop ds              ; DS = הזיכרון המשותף (המקור לשחזור)
    push cs
    pop es              ; ES = הזירה (היעד)
heal:
    xor si, si
    mov di, bp
    mov cx, (finish - start + 1) / 2
    rep movsw           ; שחזור: מילה בכל תור
    jmp heal
finish:` },
{ id: "twin1", name: "twin1", title: "צוות: מפציץ קדימה", level: 4, color: "#F2D27A",
  what: "שורד 1 בצוות. כותב לזיכרון המשותף איפה הוא, ומפציץ קדימה עם rep stosw.",
  src: `; שורד 1 בצוות: מדווח לזיכרון המשותף איפה הוא, ואז מפציץ קדימה
start:
    push es
    pop ds              ; DS = הזיכרון המשותף (אין [es:...] במנוע)
    mov [0], ax         ; משותף:0 = הכתובת שלי
    push cs
    pop ds              ; DS חוזר לזירה
    push cs
    pop es
    mov bp, ax
    lea di, [bp + finish - start]
    mov ax, 0CCCCh
again:
    mov cx, 7000h
    rep stosw           ; קדימה, מילה בכל תור
    lea di, [bp + finish - start]
    jmp again
finish:` },
{ id: "twin2", name: "twin2", title: "צוות: מפציץ אחורה", level: 4, color: "#E2B95A",
  what: "שורד 2 בצוות. מחכה לכתובת של השותף, ומפציץ אחורה עד ממש לפני השותף.",
  src: `; שורד 2 בצוות: מפציץ אחורה, ונעצר לפני השותף
start:
    mov bp, ax
    push es
    pop ds              ; DS = הזיכרון המשותף
wait1:
    mov si, [0]         ; הכתובת של השותף
    or si, si
    jz wait1            ; 0 = עוד לא דיווח
    push cs
    pop ds
    push cs
    pop es
    std                 ; אחורה
    mov ax, 0CCCCh
again:
    lea di, [bp - 2]    ; מתחת לעצמנו
    mov cx, bp
    sub cx, si          ; המרחק לשותף (אם הוא מתחתינו)
    sub cx, 200h        ; שוליים
    shr cx, 1
    rep stosw
    jmp again` },
{ id: "jumper1", name: "jumper1", title: "צוות: קופץ לשותף", level: 5, color: "#9FD3E8",
  what: "שורד 1 בצוות, 14 בייטים. מחכה שהשותף יכתוב כתובת, וקופץ לתוך הקוד שלו. מאותו רגע שני \"מעבדים\" מריצים את הקוד של השותף. כך עושים שורדים אמיתיים מהגמר.",
  src: `; שורד 1: "קפיצה לשותף". מחכה שהשותף יכתוב את הכתובת שלו, וקופץ לתוך הקוד שלו
start:
    push es
    pop ds
wait1:
    mov bx, [0]
    or bx, bx
    jz wait1
    push cs
    pop ds
    jmp bx              ; מכאן שני "מעבדים" מריצים את אותו קוד` },
{ id: "jumper2", name: "jumper2", title: "צוות: מארח", level: 5, color: "#7FC4DD",
  what: "שורד 2 בצוות. משאיר לשותף כתובת של שגרה שמפציצה אחורה, ובעצמו מפציץ קדימה.",
  src: `; שורד 2: משאיר לשותף כתובת של שגרת הפצצה לאחור, ובעצמו מפציץ קדימה
start:
    mov bp, ax
    lea bx, [bp + back - start]
    push es
    pop ds
    mov [0], bx         ; שורד 1 יקפוץ לכאן
    push cs
    pop ds
    push cs
    pop es
    mov ax, 0CCCCh
fwd:
    lea di, [bp + finish - start]
    mov cx, 7800h
    rep stosw           ; קדימה
    jmp fwd
back:                   ; כאן רץ שורד 1, עם האוגרים שלו
    call b0
b0:
    pop bp
    sub bp, b0 - start  ; BP = תחילת הקוד
    push cs
    pop es
    mov ax, 0CCCCh
    std                 ; אחורה
b1:
    lea di, [bp - 2]
    mov cx, 7800h
    rep stosw
    jmp b1
finish:` },
{ id: "vault", name: "vault", title: "זומבי \"כספת\"", level: 4, color: "#9AA597", zombie: true,
  what: "זומבי: מחכה שמישהו יכתוב מפתח בכתובת קבועה (0FF00h), ואז קופץ לכתובת שב-0FF02h. כמו הזומבים האמיתיים של 2024, שהם חידות. זומבים רצים 2 פקודות בכל סבב.",
  src: `; זומבי "כספת": מחכה למפתח בכתובת קבועה בזירה, ואז קופץ לכתובת שמישהו השאיר לו
start:
    mov dx, [0FF00h]
    xor dx, 1234h
    cmp dx, 5678h       ; המפתח: [0FF00h] = 444Ch
    jne start
    jmp [0FF02h]        ; קופץ לאן שכתוב ב-[0FF02h]` },
{ id: "taker", name: "taker", title: "משתלט על הכספת", level: 4, color: "#E79AD8",
  what: "כותב לכספת את המפתח ואת הכתובת של קוד הפצצה שלו. הזומבי רץ את הקוד שלו במהירות כפולה, והשורד עצמו נשאר 2 בייטים של jmp.",
  src: `; משתלט: מכין קוד לזומבי, נותן לו את המפתח, ונשאר קטן
start:
    mov bp, ax
    lea bx, [bp + forz - start]
    mov [0FF02h], bx    ; הכתובת שאליה הזומבי יקפוץ
    mov word [0FF00h], 444Ch  ; המפתח
idle:
    jmp idle            ; השורד עצמו: 2 בייטים בלבד
forz:                   ; מכאן רץ הזומבי, במהירות כפולה, עם האוגרים שלו
    call fz0
fz0:
    pop bp
    sub bp, fz0 - start ; BP = תחילת הקוד של המשתלט
    push cs
    pop es
    mov ax, 0CCCCh
    lea di, [bp + finish - start]
fz:
    mov cx, 7000h
    rep stosw
    lea di, [bp + finish - start]
    jmp fz
finish:` },
];
SURVIVORS.push({ id: "stamp", name: "stamp", title: "החותמת: מפציץ ראשון", level: 1, color: "#EBB04E",
  what: "המפציץ של שיעור z14: מתחיל מיד אחרי עצמו וכותב CCh כל 4 בייטים. 4 מחלק את 65,536, ולכן הוא לא נוחת על הקוד שלו.",
  src: `; החותמת: CCh כל 4 בייטים, מיד אחרי הקוד
start:
    mov bx, ax          ; AX = איפה נטענו
    add bx, end-start   ; BX = מיד אחרי הקוד שלנו
    mov al, 0CCh        ; החותמת
bomb:
    mov [bx], al        ; הטבעה
    add bx, 4           ; ארבע צנצנות קדימה
    jmp bomb
end:` });
