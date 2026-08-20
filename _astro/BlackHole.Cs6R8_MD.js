import{j as g}from"./jsx-runtime.D_zvdyIk.js";import{r as l}from"./index.DeO6U63H.js";const h=`#define _Speed 3.0  //disk rotation speed
#define _Steps  8. //disk texture layers (increased for quality)
#define _Size 0.3 //size of BH
#define _DiskTilt -0.4 //disk tilt angle in radians (~23 degrees)

// Rotate around X axis (for disk tilt)
vec3 rotateX(vec3 v, float a) {
    float c = cos(a), s = sin(a);
    return vec3(v.x, c*v.y - s*v.z, s*v.y + c*v.z);
}

float hash(float x){ return fract(sin(x)*152754.742);}
float hash(vec2 x){	return hash(x.x + hash(x.y));}

float value(vec2 p, float f) //value noise
{
    float bl = hash(floor(p*f + vec2(0.,0.)));
    float br = hash(floor(p*f + vec2(1.,0.)));
    float tl = hash(floor(p*f + vec2(0.,1.)));
    float tr = hash(floor(p*f + vec2(1.,1.)));
    
    vec2 fr = fract(p*f);    
    fr = (3. - 2.*fr)*fr*fr;	
    float b = mix(bl, br, fr.x);	
    float t = mix(tl, tr, fr.x);
    return  mix(b,t, fr.y);
}

vec4 background(vec3 ray, float time)
{
    // Rotate the ray to make stars drift behind the black hole
    float a = time * 0.025;
    float c = cos(a), s = sin(a);
    vec3 rotRay = vec3(c*ray.x - s*ray.z, ray.y, s*ray.x + c*ray.z);
    
    vec2 uv = rotRay.xy;
    
    if( abs(rotRay.x) > 0.5)
        uv.x = rotRay.z;
    else if( abs(rotRay.y) > 0.5)
        uv.y = rotRay.z;

    // High quality stars - multiple layers for depth
    float stars1 = value(uv * 3., 100.);
    float stars2 = value(uv * 5. + 0.5, 150.);
    float stars3 = value(uv * 8. + 1.0, 200.);
    
    stars1 = pow(stars1, 280.) * 80.;
    stars2 = pow(stars2, 350.) * 40.;
    stars3 = pow(stars3, 400.) * 20.;
    
    float brightness = clamp(stars1 + stars2 + stars3, 0., 1.);
    
    // Subtle color variation - mostly white with hints of blue/yellow
    float colorVar = value(uv * 2., 20.);
    vec3 starColor = mix(vec3(0.9, 0.95, 1.0), vec3(1.0, 0.98, 0.9), colorVar);
    
    return vec4(brightness * starColor, 1.);
}

vec4 raymarchDisk(vec3 ray, vec3 zeroPos)
{
    //return vec4(1.,1.,1.,0.); //no disk
    
	vec3 position = zeroPos;      
    float lengthPos = length(position.xz);
    float dist = min(1., lengthPos*(1./_Size) *0.5) * _Size * 0.4 *(1./_Steps) /( abs(ray.y) );

    position += dist*_Steps*ray*0.5;     

    vec2 deltaPos;
    deltaPos.x = -zeroPos.z*0.01 + zeroPos.x;
    deltaPos.y = zeroPos.x*0.01 + zeroPos.z;
    deltaPos = normalize(deltaPos - zeroPos.xz);
    
    float parallel = dot(ray.xz, deltaPos);
    parallel /= sqrt(lengthPos);
    parallel *= 0.5;
    float redShift = parallel +0.3;
    redShift *= redShift;

    redShift = clamp(redShift, 0., 1.);
    
    float disMix = clamp((lengthPos - _Size * 2.)*(1./_Size)*0.24, 0., 1.);
    vec3 insideCol =  mix(vec3(1.0,0.8,0.0), vec3(0.5,0.13,0.02)*0.2, disMix);
    
    insideCol *= mix(vec3(0.4, 0.2, 0.1), vec3(1.6, 2.4, 4.0), redShift);
	insideCol *= 1.25;
    redShift += 0.12;
    redShift *= redShift;

    vec4 o = vec4(0.);

    for(float i = 0. ; i < _Steps; i++)
    {                      
        position -= dist * ray ;  

        float intensity =clamp( 1. - abs((i - 0.8) * (1./_Steps) * 2.), 0., 1.); 
        float lengthPos = length(position.xz);
        float distMult = 1.;

        distMult *=  clamp((lengthPos -  _Size * 0.75) * (1./_Size) * 1.5, 0., 1.);        
        distMult *= clamp(( _Size * 10. -lengthPos) * (1./_Size) * 0.20, 0., 1.);
        distMult *= distMult;

        float u = lengthPos + iTime* _Size*0.3 + intensity * _Size * 0.2;

        vec2 xy ;
        float rot = mod(iTime*_Speed, 8192.);
        xy.x = -position.z*sin(rot) + position.x*cos(rot);
        xy.y = position.x*sin(rot) + position.z*cos(rot);

        float x = abs( xy.x/(xy.y));         
		float angle = 0.02*atan(x);
  
        const float f = 70.;
        float noise = value( vec2( angle, u * (1./_Size) * 0.05), f);
        noise = noise*0.66 + 0.33*value( vec2( angle, u * (1./_Size) * 0.05), f*2.);     

        float extraWidth =  noise * 1. * (1. -  clamp(i * (1./_Steps)*2. - 1., 0., 1.));

        float alpha = clamp(noise*(intensity + extraWidth)*( (1./_Size) * 10.  + 0.01 ) *  dist * distMult , 0., 1.);

        vec3 col = 2.*mix(vec3(0.3,0.2,0.15)*insideCol, insideCol, min(1.,intensity*2.));
        o = clamp(vec4(col*alpha + o.rgb*(1.-alpha), o.a*(1.-alpha) + alpha), vec4(0.), vec4(1.));

        lengthPos *= (1./_Size);
   
        o.rgb+= redShift*(intensity*1. + 0.5)* (1./_Steps) * 100.*distMult/(lengthPos*lengthPos);
    }  
 
    o.rgb = clamp(o.rgb - 0.005, 0., 1.);
    return o ;
}


void Rotate( inout vec3 vector, vec2 angle )
{
	vector.yz = cos(angle.y)*vector.yz
				+sin(angle.y)*vec2(-1,1)*vector.zy;
	vector.xz = cos(angle.x)*vector.xz
				+sin(angle.x)*vec2(-1,1)*vector.zx;
}

void mainImage( out vec4 colOut, in vec2 fragCoord )
{
    colOut = vec4(0.);
    
    vec2 fragCoordRot;
    fragCoordRot.x = fragCoord.x;
    fragCoordRot.y = fragCoord.y;

    // Camera setup
    float aspectRatio = iResolution.x / iResolution.y;
    float distanceScale = 1.0;
    
    // Static camera - side view to see tilted disk edge and lensing
    float camDist = 9.0 / distanceScale;
    
    vec3 camPos = vec3(camDist, 0.8, 0.);  // Pure side view, elevated
    vec3 camTarget = vec3(0., 0., 0.);
    vec3 camUp = vec3(0., 1., 0.);

    // Calculate camera basis vectors
    vec3 camDir = normalize(camTarget - camPos);
    vec3 camRight = normalize(cross(camDir, camUp));
    camUp = normalize(cross(camRight, camDir));
    
    // Calculate ray direction - centered on all screen sizes
    vec2 screenPos = (fragCoordRot - iResolution.xy*.5);
    // Use consistent FOV - divide by max dimension to prevent tilt on portrait
    float fovScale = max(iResolution.x, iResolution.y);
    screenPos /= fovScale;
    
    vec3 ray = normalize(camDir + screenPos.x * camRight + screenPos.y * camUp);
    
    // Set initial ray position to camera position
    vec3 pos = camPos;
    
    vec4 col = vec4(0.); 
    vec4 glow = vec4(0.); 
    vec4 outCol = vec4(100.);

    for(int disks = 0; disks < 28; disks++) //more steps for smoother lensing
    {

        for (int h = 0; h < 8; h++) //more iterations for quality
        {
            // Transform to disk space for step distance calculation
            vec3 posDisk = rotateX(pos, _DiskTilt);
            vec3 rayDisk = rotateX(ray, _DiskTilt);
            
            float dotpos = dot(pos,pos);
            float invDist = inversesqrt(dotpos); //1/distance to BH
            float centDist = dotpos * invDist; 	//distance to BH
            float stepDist = 0.92 * abs(posDisk.y / rayDisk.y);  //conservative distance to tilted disk
            float farLimit = centDist * 0.5; //limit step size far from to BH
            float closeLimit = centDist*0.1 + 0.05*centDist*centDist*(1./_Size); //limit step size closse to BH
            stepDist = min(stepDist, min(farLimit, closeLimit));
			
            float invDistSqr = invDist * invDist;
            float bendForce = stepDist * invDistSqr * _Size * 0.625;  //bending force
            ray =  normalize(ray - (bendForce * invDist )*pos);  //bend ray towards BH
            pos += stepDist * ray; 
            
            glow += vec4(1.2, 1.1, 1.0, 1.0) * (0.01 * stepDist * invDistSqr * invDistSqr * clamp(centDist * 2. - 1.2, 0., 1.));
            
            // Subtle photon sphere glow at ~1.5 Schwarzschild radius
            float photonRing = exp(-pow((centDist - _Size * 1.5) * 20.0, 2.0)) * 0.25;
            glow.rgb += vec3(1.0, 0.95, 0.9) * photonRing * stepDist;
        }

        float dist2 = length(pos);

        if(dist2 < _Size * 0.1) //ray sucked in to BH
        {
            outCol =  vec4( col.rgb * col.a + glow.rgb *(1.-col.a ) ,1.) ;
            break;
        }

        else if(dist2 > _Size * 1000.) //ray escaped BH
        {                   
            vec4 bg = background(ray, iTime);
            outCol = vec4(col.rgb*col.a + bg.rgb*(1.-col.a)  + glow.rgb *(1.-col.a    ), 1.);       
            break;
        }

        // Check disk intersection in tilted disk space
        vec3 posDisk = rotateX(pos, _DiskTilt);
        vec3 rayDisk = rotateX(ray, _DiskTilt);
        
        if (abs(posDisk.y) <= _Size * 0.002 ) //ray hit tilted accretion disk
        {                             
            vec4 diskCol = raymarchDisk(rayDisk, posDisk);   //render disk in disk space
            posDisk.y = 0.;
            posDisk += abs(_Size * 0.001 / rayDisk.y) * rayDisk;
            pos = rotateX(posDisk, -_DiskTilt); // transform back to world space
            col = vec4(diskCol.rgb*(1.-col.a) + col.rgb, col.a + diskCol.a*(1.-col.a));
        }	
    }
   
    //if the ray never escaped or got sucked in
    if(outCol.r == 100.)
        outCol = vec4(col.rgb + glow.rgb *(col.a +  glow.a) , 1.);

    col = outCol;
    
    // Simple gamma correction
    col.rgb = pow(col.rgb, vec3(0.6));
    
    // Edge vignette - fade to pure black at edges
    vec2 uv = fragCoord / iResolution.xy;
    vec2 vignetteCenter = vec2(0.5, 0.5);
    float vignetteDist = length((uv - vignetteCenter) * vec2(iResolution.x/iResolution.y, 1.0));
    float vignette = 1.0 - smoothstep(0.3, 0.85, vignetteDist);
    col.rgb *= vignette;

    // 1-LSB dither: breaks up 8-bit banding in the dark glow gradients
    col.rgb += (hash(fragCoord) - 0.5) / 255.0;

    colOut = col;
}
`,y=`
attribute vec2 position;
varying vec2 fragCoord;
void main() {
  fragCoord = position;
  gl_Position = vec4(position, 0, 1);
}
`;function d(t,i,n){const e=t.createShader(i);if(t.shaderSource(e,n),t.compileShader(e),!t.getShaderParameter(e,t.COMPILE_STATUS))throw new Error(t.getShaderInfoLog(e));return e}function S(t,i,n){const e=d(t,t.VERTEX_SHADER,i),a=d(t,t.FRAGMENT_SHADER,n),o=t.createProgram();if(t.attachShader(o,e),t.attachShader(o,a),t.linkProgram(o),!t.getProgramParameter(o,t.LINK_STATUS))throw new Error(t.getProgramInfoLog(o));return o}function z(){const t=l.useRef(null),i=l.useRef(null);return l.useEffect(()=>{const n=t.current,e=n.getContext("webgl");if(!e)return;function a(){const r=Math.min(window.devicePixelRatio||1,1.5),s=n.getBoundingClientRect();(n.width!==s.width*r||n.height!==s.height*r)&&(n.width=s.width*r,n.height=s.height*r,e.viewport(0,0,n.width,n.height))}a();const o=S(e,y,`
      precision highp float;
      varying vec2 fragCoord;
      uniform float iTime;
      uniform vec2 iResolution;
      uniform vec2 iMouse;
      ${h.replace("void mainImage( out vec4 colOut, in vec2 fragCoord )",`
        void mainImage( out vec4 colOut, in vec2 fragCoord )
      `)}
      void main() {
        vec4 color = vec4(0.0);
        mainImage(color, (fragCoord * 0.5 + 0.5) * iResolution);
        gl_FragColor = color;
      }
    `),v=e.createBuffer();e.bindBuffer(e.ARRAY_BUFFER,v),e.bufferData(e.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]),e.STATIC_DRAW);const f=e.getAttribLocation(o,"position");e.enableVertexAttribArray(f),e.vertexAttribPointer(f,2,e.FLOAT,!1,0,0);const m=e.getUniformLocation(o,"iTime"),p=e.getUniformLocation(o,"iResolution"),u=e.getUniformLocation(o,"iMouse");window.addEventListener("resize",a);function c(r){if(document.body.dataset.panelOpen){i.current=requestAnimationFrame(c);return}a(),e.viewport(0,0,n.width,n.height),e.useProgram(o),e.uniform1f(m,r*.001),e.uniform2f(p,n.width,n.height),e.uniform2f(u,0,0),e.drawArrays(e.TRIANGLES,0,6),i.current=requestAnimationFrame(c)}return i.current=requestAnimationFrame(c),()=>{window.removeEventListener("resize",a),i.current&&cancelAnimationFrame(i.current)}},[]),g.jsx("canvas",{ref:t,style:{width:"100%",height:"100%",display:"block"}})}export{z as default};
