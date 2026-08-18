const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");

function resize() {
    canvas.width = innerWidth;
    canvas.height = innerHeight;
}

resize();

addEventListener("resize", resize);

const mouse = {
    x: innerWidth / 2,
    y: innerHeight / 2
};

addEventListener("mousemove", e => {
    mouse.x = e.clientX;
    mouse.y = e.clientY;
});

addEventListener(
    "touchmove",
    e => {
        mouse.x = e.touches[0].clientX;
        mouse.y = e.touches[0].clientY;
    },
    { passive: true }
);


// ---------------- SIZE ----------------

const SCALE = 1.8;


// ---------------- SPINE ----------------

const SEG_COUNT = 22;
const SEG_DIST = 15 * SCALE;

const spine = [];

for (let i = 0; i < SEG_COUNT; i++) {
    spine.push({
        x: mouse.x,
        y: mouse.y
    });
}


function updateSpine() {

    spine[0].x += (mouse.x - spine[0].x) * 0.24;
    spine[0].y += (mouse.y - spine[0].y) * 0.24;

    for (let i = 1; i < SEG_COUNT; i++) {

        const prev = spine[i - 1];
        const cur = spine[i];

        const dx = cur.x - prev.x;
        const dy = cur.y - prev.y;

        const dist = Math.hypot(dx, dy) || 0.0001;

        const nx = prev.x + (dx / dist) * SEG_DIST;
        const ny = prev.y + (dy / dist) * SEG_DIST;

        cur.x += (nx - cur.x) * 0.85;
        cur.y += (ny - cur.y) * 0.85;
    }
}


function angleAt(i) {

    const a = spine[Math.max(0, i - 1)];
    const b = spine[Math.min(SEG_COUNT - 1, i + 1)];

    return Math.atan2(
        b.y - a.y,
        b.x - a.x
    );
}


// ---------------- LEGS ----------------

const L1 = 30 * SCALE;
const L2 = 30 * SCALE;


function easeInOut(t) {

    return t < 0.5
        ? 2 * t * t
        : 1 - Math.pow(-2 * t + 2, 2) / 2;
}


function makeLeg(
    spineIndex,
    side,
    downLen,
    bend,
    phaseGroup
) {

    const hip = spine[spineIndex];

    return {
        spineIndex,
        side,
        downLen,
        bend,
        phaseGroup,

        foot: {
            x: hip.x + side * 14 * SCALE,
            y: hip.y + downLen
        },

        stepping: false,

        from: {
            x: 0,
            y: 0
        },

        to: {
            x: 0,
            y: 0
        },

        t: 0
    };
}


// 3 pairs along the spine = 6 legs

const legs = [

    makeLeg(3, -1, 52 * SCALE, -1, 0),
    makeLeg(3, 1, 52 * SCALE, 1, 1),

    makeLeg(10, -1, 60 * SCALE, -1, 1),
    makeLeg(10, 1, 60 * SCALE, 1, 0),

    makeLeg(16, -1, 66 * SCALE, -1, 0),
    makeLeg(16, 1, 66 * SCALE, 1, 1)

];


const STEP_THRESHOLD = 40 * SCALE;
const STEP_SPEED = 0.11;
const LIFT = 15 * SCALE;


function hipPos(leg) {

    const s = spine[leg.spineIndex];

    const a = angleAt(leg.spineIndex);

    const perp = a + Math.PI / 2;

    return {

        x:
            s.x +
            Math.cos(perp) *
            leg.side *
            10 *
            SCALE,

        y:
            s.y +
            Math.sin(perp) *
            leg.side *
            10 *
            SCALE
    };
}


function updateLegs() {

    for (const leg of legs) {

        const hip = hipPos(leg);

        const ideal = {

            x:
                hip.x +
                leg.side *
                16 *
                SCALE,

            y:
                hip.y +
                leg.downLen
        };


        if (!leg.stepping) {

            const d = Math.hypot(
                ideal.x - leg.foot.x,
                ideal.y - leg.foot.y
            );

            const threshold =
                STEP_THRESHOLD +
                leg.phaseGroup * 10;


            if (d > threshold) {

                leg.stepping = true;

                leg.t = 0;

                leg.from = {
                    x: leg.foot.x,
                    y: leg.foot.y
                };


                const dirX =
                    mouse.x -
                    spine[leg.spineIndex].x;

                const dirY =
                    mouse.y -
                    spine[leg.spineIndex].y;

                const dlen =
                    Math.hypot(dirX, dirY) || 1;


                leg.to = {

                    x:
                        ideal.x +
                        (dirX / dlen) *
                        8 *
                        SCALE,

                    y:
                        ideal.y +
                        (dirY / dlen) *
                        4
                };
            }
        }


        if (leg.stepping) {

            leg.t += STEP_SPEED;

            const rawT =
                Math.min(leg.t, 1);

            const t =
                easeInOut(rawT);

            const lift =
                Math.sin(rawT * Math.PI) *
                LIFT;


            leg.foot.x =
                leg.from.x +
                (leg.to.x - leg.from.x) *
                t;


            leg.foot.y =
                leg.from.y +
                (leg.to.y - leg.from.y) *
                t -
                lift;


            if (leg.t >= 1) {

                leg.stepping = false;

                leg.foot.x =
                    leg.to.x;

                leg.foot.y =
                    leg.to.y;
            }
        }
    }
}


// ---------------- KNEE ----------------

function solveKnee(
    hip,
    foot,
    l1,
    l2,
    bendSign
) {

    let dx =
        foot.x - hip.x;

    let dy =
        foot.y - hip.y;

    let dist =
        Math.hypot(dx, dy);


    dist = Math.min(
        Math.max(
            dist,
            Math.abs(l1 - l2) + 0.5
        ),
        l1 + l2 - 0.5
    );


    const baseAngle =
        Math.atan2(dy, dx);


    const cosA =
        (
            l1 * l1 +
            dist * dist -
            l2 * l2
        ) /
        (2 * l1 * dist);


    const angA =
        Math.acos(
            Math.min(
                1,
                Math.max(-1, cosA)
            )
        );


    const kneeAngle =
        baseAngle +
        bendSign * angA;


    return {

        x:
            hip.x +
            Math.cos(kneeAngle) *
            l1,

        y:
            hip.y +
            Math.sin(kneeAngle) *
            l1
    };
}


// ---------------- DRAW SPINE ----------------

function drawSpine() {

    ctx.strokeStyle =
        "rgba(215,225,220,0.6)";

    ctx.lineWidth = 1.3;

    ctx.lineJoin = "round";

    ctx.lineCap = "round";


    ctx.beginPath();

    ctx.moveTo(
        spine[0].x,
        spine[0].y
    );


    for (
        let i = 1;
        i < SEG_COUNT - 1;
        i++
    ) {

        const mx =
            (
                spine[i].x +
                spine[i + 1].x
            ) / 2;


        const my =
            (
                spine[i].y +
                spine[i + 1].y
            ) / 2;


        ctx.quadraticCurveTo(
            spine[i].x,
            spine[i].y,
            mx,
            my
        );
    }


    ctx.stroke();


    // Ribcage

    const CHEST_START = 2;
    const CHEST_END = 13;


    for (
        let i = 0;
        i < SEG_COUNT;
        i++
    ) {

        const s = spine[i];

        const a = angleAt(i);

        const perp =
            a + Math.PI / 2;


        if (
            i >= CHEST_START &&
            i <= CHEST_END
        ) {

            const t =
                (i - CHEST_START) /
                (CHEST_END - CHEST_START);


            const ribLen =
                (
                    18 *
                    Math.sin(t * Math.PI) +
                    4
                ) *
                SCALE;


            ctx.strokeStyle =
                "rgba(225,235,230,0.75)";

            ctx.lineWidth = 1.2;

            ctx.lineCap = "round";


            [-1, 1].forEach(side => {

                const tipx =
                    s.x +
                    Math.cos(perp) *
                    side *
                    ribLen;


                const tipy =
                    s.y +
                    Math.sin(perp) *
                    side *
                    ribLen;


                const midx =
                    s.x +
                    Math.cos(perp) *
                    side *
                    ribLen *
                    0.6 +
                    Math.cos(a) *
                    ribLen *
                    0.18;


                const midy =
                    s.y +
                    Math.sin(perp) *
                    side *
                    ribLen *
                    0.6 +
                    Math.sin(a) *
                    ribLen *
                    0.18;


                ctx.beginPath();

                ctx.moveTo(
                    s.x,
                    s.y
                );


                ctx.quadraticCurveTo(
                    midx,
                    midy,
                    tipx,
                    tipy
                );


                ctx.stroke();


                ctx.beginPath();

                ctx.arc(
                    tipx,
                    tipy,
                    1.3,
                    0,
                    Math.PI * 2
                );


                ctx.fillStyle =
                    "rgba(220,230,225,0.6)";

                ctx.fill();
            });
        }


        // Vertebra joint

        const r =
            Math.max(
                1.8,
                6.5 - i * 0.24
            ) *
            SCALE;


        ctx.beginPath();

        ctx.arc(
            s.x,
            s.y,
            r,
            0,
            Math.PI * 2
        );


        ctx.strokeStyle =
            "rgba(225,235,230,0.85)";

        ctx.lineWidth = 1;

        ctx.stroke();
    }


    const head = spine[0];

    const a = angleAt(0);

    drawSkull(head, a);
}


// ---------------- SKULL ----------------

function drawSkull(head, a) {

    const perp =
        a + Math.PI / 2;


    const fwd = {

        x: Math.cos(a),
        y: Math.sin(a)

    };


    const side = {

        x: Math.cos(perp),
        y: Math.sin(perp)

    };


    const snoutLen =
        24 * SCALE;


    const backLen =
        7 * SCALE;


    const crownW =
        6.5 * SCALE;


    const jawW =
        3.5 * SCALE;


    const tip = {

        x:
            head.x +
            fwd.x *
            snoutLen,

        y:
            head.y +
            fwd.y *
            snoutLen

    };


    const crownPeak = {

        x:
            head.x -
            fwd.x * 2 +
            side.x *
            crownW,

        y:
            head.y -
            fwd.y * 2 +
            side.y *
            crownW

    };


    const backT = {

        x:
            head.x -
            fwd.x *
            backLen +
            side.x *
            2.5 *
            SCALE,

        y:
            head.y -
            fwd.y *
            backLen +
            side.y *
            2.5 *
            SCALE

    };


    const backB = {

        x:
            head.x -
            fwd.x *
            backLen -
            side.x *
            2.5 *
            SCALE,

        y:
            head.y -
            fwd.y *
            backLen -
            side.y *
            2.5 *
            SCALE

    };


    const jawHinge = {

        x:
            head.x -
            fwd.x +
            -side.x *
            jawW,

        y:
            head.y -
            fwd.y +
            -side.y *
            jawW

    };


    ctx.strokeStyle =
        "rgba(230,238,232,0.9)";

    ctx.lineWidth = 1.2;

    ctx.lineCap = "round";

    ctx.lineJoin = "round";


    // Cranium

    ctx.beginPath();

    ctx.moveTo(
        backT.x,
        backT.y
    );


    ctx.quadraticCurveTo(
        crownPeak.x,
        crownPeak.y,
        tip.x,
        tip.y
    );


    ctx.stroke();


    // Back of skull

    ctx.beginPath();

    ctx.moveTo(
        backT.x,
        backT.y
    );


    ctx.quadraticCurveTo(
        head.x -
            fwd.x *
            backLen *
            1.3,

        head.y -
            fwd.y *
            backLen *
            1.3,

        jawHinge.x,
        jawHinge.y
    );


    ctx.stroke();


    // Lower jaw

    const jawTip = {

        x:
            tip.x -
            fwd.x *
            4 *
            SCALE -
            side.x *
            2.5 *
            SCALE,

        y:
            tip.y -
            fwd.y *
            4 *
            SCALE -
            side.y *
            2.5 *
            SCALE

    };


    const jawMid = {

        x:
            head.x +
            fwd.x *
            10 *
            SCALE -
            side.x *
            jawW *
            0.7,

        y:
            head.y +
            fwd.y *
            10 *
            SCALE -
            side.y *
            jawW *
            0.7

    };


    ctx.beginPath();

    ctx.moveTo(
        jawHinge.x,
        jawHinge.y
    );


    ctx.quadraticCurveTo(
        jawMid.x,
        jawMid.y,
        jawTip.x,
        jawTip.y
    );


    ctx.stroke();


    // Teeth

    ctx.fillStyle =
        "rgba(230,238,232,0.85)";


    const toothCount = 4;


    for (
        let i = 0;
        i < toothCount;
        i++
    ) {

        const t =
            0.25 +
            (i / (toothCount - 1)) *
            0.65;


        const bx =
            jawHinge.x +
            (jawTip.x - jawHinge.x) *
            t;


        const by =
            jawHinge.y +
            (jawTip.y - jawHinge.y) *
            t;


        const tx =
            bx +
            side.x *
            1.8 *
            SCALE;


        const ty =
            by +
            side.y *
            1.8 *
            SCALE;


        ctx.beginPath();


        ctx.moveTo(
            bx -
                fwd.x *
                1.2 *
                SCALE,

            by -
                fwd.y *
                1.2 *
                SCALE
        );


        ctx.lineTo(
            bx +
                fwd.x *
                1.2 *
                SCALE,

            by +
                fwd.y *
                1.2 *
                SCALE
        );


        ctx.lineTo(
            tx,
            ty
        );


        ctx.closePath();

        ctx.fill();
    }


    // Eye

    const eyeC = {

        x:
            head.x +
            fwd.x *
            4 *
            SCALE +
            side.x *
            3.6 *
            SCALE,

        y:
            head.y +
            fwd.y *
            4 *
            SCALE +
            side.y *
            3.6 *
            SCALE

    };


    ctx.beginPath();

    ctx.arc(
        eyeC.x,
        eyeC.y,
        2.6 * SCALE,
        0,
        Math.PI * 2
    );

    ctx.stroke();


    ctx.beginPath();

    ctx.arc(
        eyeC.x,
        eyeC.y,
        0.8 * SCALE,
        0,
        Math.PI * 2
    );


    ctx.fillStyle =
        "rgba(230,238,232,0.9)";

    ctx.fill();


    // Nose

    const nose = {

        x:
            head.x +
            fwd.x *
            18 *
            SCALE,

        y:
            head.y +
            fwd.y *
            18 *
            SCALE

    };


    ctx.beginPath();

    ctx.ellipse(
        nose.x,
        nose.y,
        1.4 * SCALE,
        0.9 * SCALE,
        a,
        0,
        Math.PI * 2
    );

    ctx.stroke();
}


// ---------------- DRAW LEGS ----------------

function drawLeg(leg) {

    const hip =
        hipPos(leg);


    const knee =
        solveKnee(
            hip,
            leg.foot,
            L1,
            L2,
            leg.bend
        );


    ctx.lineJoin = "round";

    ctx.lineCap = "round";


    ctx.strokeStyle =
        leg.stepping
            ? "rgba(255,255,255,0.95)"
            : "rgba(205,215,210,0.72)";


    ctx.lineWidth = 1.5;


    ctx.beginPath();

    ctx.moveTo(
        hip.x,
        hip.y
    );


    ctx.lineTo(
        knee.x,
        knee.y
    );


    ctx.lineTo(
        leg.foot.x,
        leg.foot.y
    );


    ctx.stroke();


    [hip, knee].forEach(p => {

        ctx.beginPath();

        ctx.arc(
            p.x,
            p.y,
            2 * SCALE,
            0,
            Math.PI * 2
        );


        ctx.strokeStyle =
            "rgba(225,235,230,0.85)";

        ctx.stroke();

    });


    ctx.beginPath();

    ctx.arc(
        leg.foot.x,
        leg.foot.y,
        2.2 * SCALE,
        0,
        Math.PI * 2
    );


    ctx.fillStyle =
        "rgba(255,255,255,0.9)";

    ctx.fill();
}


// ---------------- ANIMATION ----------------

function animate() {

    ctx.fillStyle =
        "rgba(5,5,5,0.30)";

    ctx.fillRect(
        0,
        0,
        canvas.width,
        canvas.height
    );


    updateSpine();

    updateLegs();


    legs.forEach(drawLeg);

    drawSpine();


    requestAnimationFrame(animate);
}


animate();