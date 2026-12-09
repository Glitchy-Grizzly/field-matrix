// ==========================================================
// THE BENCH MATRIX V2.1 - PRODUCTION OPENSCAD GENERATOR ENGINE
// ==========================================================

/**
 * 1. GENERATE SHELL (.scad)
 * Includes symmetrical 8.5mm latch bosses, M3 screw-head counterbores,
 * blind self-threading bottom sockets, full-span catch hooks, and parking detents.
 */
export function generateBenchShellSCAD({
    width = 200,
    depth = 150,
    height = 50,
    numDrawers = 2,
    parkDetentDepth = 0.45,
} = {}) {
    return `// ==========================================
// THE BENCH MATRIX V2 - SHELL (${width}x${depth}x${height}mm | ${numDrawers}-Bay)
// ==========================================

/* [Box Dimensions] */
width = ${width};  
depth = ${depth};  
height = ${height};  // 35 (Trace), 50 (Trail), 70 (Pursuit), 100 (Frontier)
num_drawers = ${numDrawers}; 
park_detent_depth = ${parkDetentDepth}; // Stowed latch detent dome protrusion (0.35=light, 0.45=crisp)

/* [Hidden] */
wall = 2.4; 
dimple_r_outer = 4.5; 
dimple_r_inner = 2.5; 
dimple_depth = 1.4;   

latch_w = 17;         // Exact gap for 16.0mm latch + M3x30mm self-tapping screw
ear_t_bot = 6.5;      // Bottom ear thickness (holds 5.0mm self-tapping bite)
ear_t_top = 10.5;     // Top ear thickness (4.0mm counterbore + 8.0mm seat)
latch_boss_t = 8.5;   // Outward reach of hinge ears from box wall
hole_offset_x = 4.8;  // M3 screw centerline (1.4mm open air behind latch pivot)
latch_offsets = (depth >= 180) ? [-depth * 0.25, depth * 0.25] : [0]; // Auto dual side latches on deep builds (>= 180mm)

bay_w = (width - (wall * (num_drawers + 1))) / num_drawers;

// Reusable Field Matrix Hex-F + FIELD-MATRIX.CA Horizontal Lockup (2D, debossed 0.5mm on PEI-facing back wall)
module fm_hex_f_2d(s = 9.0) {
    r = s / 2;
    ring_w = max(0.85, s * 0.09);
    difference() {
        rotate([0, 0, 30]) circle(r = r, $fn = 6);
        rotate([0, 0, 30]) circle(r = r - ring_w, $fn = 6);
    }
    scale([s / 20, s / 20])
    polygon(points = [
        [-3.4, -5.6], [-1.0, -5.6], [-1.0, -1.1], [3.2, -1.1],
        [3.8,  1.2], [-1.0,  1.2], [-1.0,  3.3], [4.6,  3.3],
        [5.4,  5.6], [-3.4,  5.6]
    ]);
}

module fm_brand_backplate_2d() {
    translate([-30, 0]) fm_hex_f_2d(8.6);
    translate([-22, 0])
        text("FIELD-MATRIX.CA", size = 4.2, font = "Liberation Sans:style=Bold", halign = "left", valign = "center");
}

module bench_shell() {
    difference() {
        union() {
            // 1. Main Outer Block
            cube([width, depth, height], center=true);
            
            // 2. OPTION A: Support-Free External M3x30mm Hinge Ears
            for (side = [-1, 1], lo = latch_offsets) {
                // Bottom Ear (+Y side, flat face toward latch, 45-deg ramp on +Y underside)
                hull() {
                    translate([side * (width/2 + latch_boss_t/2), -lo + latch_w/2 + ear_t_bot/2, -height/2 + 12])
                        cube([latch_boss_t, ear_t_bot, 22], center=true);
                    translate([side * (width/2 + 0.1), -lo + latch_w/2 + ear_t_bot + latch_boss_t, -height/2 + 12])
                        cube([0.2, 0.2, 22], center=true);
                }
                // Top Ear (-Y side, flat top face for screw head, 45-deg ramp on +Y underside)
                hull() {
                    translate([side * (width/2 + latch_boss_t/2), -lo - latch_w/2 - ear_t_top + 2.75, -height/2 + 8])
                        cube([latch_boss_t, 5.5, 14], center=true);
                    translate([side * (width/2 + 0.1), -lo - latch_w/2, -height/2 + 8])
                        cube([0.2, 0.2, 14], center=true);
                    translate([side * (width/2 + 0.1), -lo - latch_w/2 - ear_t_top, -height/2 + 8])
                        cube([0.2, 0.2, 14], center=true);
                }
            }
        }
        
        // 3. Hollow Out Each Individual Drawer Bay (2.5mm thick back wall for flush 8x2mm magnets)
        for (i = [0 : num_drawers - 1]) {
            bay_center_x = -width/2 + wall + (bay_w/2) + i * (bay_w + wall);
            translate([bay_center_x, -2.5, 0])
                cube([bay_w, depth, height - (wall*2)], center=true);
        }
        
        // 4. Sealed Top Stacking Dimples
        for (x = [-width/2 + 15, width/2 - 15]) {
            for (y = [-depth/2 + 15, depth/2 - 15]) {
                translate([x, y, height/2 - dimple_depth + 0.01])
                    cylinder(h=dimple_depth, r1=dimple_r_inner, r2=dimple_r_outer, $fn=64);
            }
        }

        // 4b. Recessed Bottom Silicone Foot Pockets (10.6mm dia x 1.2mm deep, inboard of stacking pegs)
        //     + Matching Top Relief Pockets (11.4mm dia x 1.9mm deep -> 0.5mm skin) so stacked tiers' silicone feet drop in with zero compression/bowing!
        for (x = [-width/2 + 32, width/2 - 32]) {
            for (y = [-depth/2 + 28, depth/2 - 28]) {
                translate([x, y, -height/2 - 0.05])
                    cylinder(h = 1.25, d = 10.6, $fn = 48);
                translate([x, y, height/2 - 1.9])
                    cylinder(h = 1.95, d = 11.4, $fn = 48);
            }
        }

        // 4c. Exterior Rear Magnet Pockets on Back Wall (+Y = depth/2, 8.2mm dia x 2.05mm deep -> flush 8x2mm magnet + 0.45mm skin)
        for (i = [0 : num_drawers - 1]) {
            bay_center_x = -width/2 + wall + (bay_w/2) + i * (bay_w + wall);
            translate([bay_center_x, depth/2 + 0.05, 0])
                rotate([90, 0, 0])
                cylinder(h = 2.10, d = 8.2, $fn = 48);
        }
        
        // 5. Clean M3x30mm Clearance Bore, Counterbore & Self-Tapping Blind Socket
        for (side = [-1, 1], lo = latch_offsets) {
            // 5a. Top Ear Clearance Bore (3.6mm dia so self-tapping threads slide freely)
            translate([side * (width/2 + hole_offset_x), -lo - latch_w/2 - ear_t_top/2, -height/2 + 8])
                rotate([90, 0, 0])
                cylinder(h = ear_t_top + 4, r = 1.8, center=true, $fn=32);

            // 5b. Top Ear Screw Head Counterbore (4.0mm deep, stops 8.0mm above latch gap)
            translate([side * (width/2 + hole_offset_x), -lo - latch_w/2 - ear_t_top + 0.5, -height/2 + 8])
                rotate([90, 0, 0])
                cylinder(h = 5.0, r = 3.0, center=true, $fn=32);

            // 5c. Bottom Ear Blind Self-Tapping Socket (2.7mm pilot, 5.5mm deep)
            translate([side * (width/2 + hole_offset_x), -lo + latch_w/2 + 2.75, -height/2 + 8])
                rotate([90, 0, 0])
                cylinder(h = 5.5, r = 1.35, center=true, $fn=32);
        }

        // 5d. Subtle 0.5mm debossed Hex-F + FIELD-MATRIX.CA on exterior back wall (PEI-facing, clears all rear magnets!)
        translate([0, depth/2 - 0.50, -height/2 + 6.5])
            rotate([90, 0, 180])
            linear_extrude(0.55)
            fm_brand_backplate_2d();
    }
    
            // 6. Standalone Support-Free Top Catch Hook + Flat-Rib Parking Detent
    for (side = [-1, 1], lo = latch_offsets) {
        // Catch Hook with 1.0mm Recessed Locking Notch (45-deg self-supporting ramp on +Y underside for back-wall printing)
        // Main flat-bottom catch bar (Z = height/2 - 2.0 .. height/2 - 4.2)
        hull() {
            translate([side * (width/2 + 3.25), -lo, height/2 - 3.1])
                cube([6.5, latch_w, 2.2], center=true);
            translate([side * (width/2 + 0.1), -lo + latch_w/2 + 6.5, height/2 - 3.1])
                cube([0.2, 0.2, 2.2], center=true);
        }
        // Outer 0.45mm downward locking barb (X = +4.7..+6.5, Z = height/2 - 4.2 .. height/2 - 4.65) for tight zero-rattle tier lock
        hull() {
            translate([side * (width/2 + 5.6), -lo, height/2 - 4.425])
                cube([1.8, latch_w, 0.45], center=true);
            translate([side * (width/2 + 4.7), -lo + latch_w/2 + 2.0, height/2 - 3.1])
                cube([0.2, 0.2, 2.2], center=true);
        }
        // Smooth low-profile Parking Detent Dome on Bottom Ear (R = 12.41mm from M3 pivot, matches latch dimple at ~174° stowed)
        translate([side * (width/2 + hole_offset_x - 2.0), -lo + latch_w/2, -height/2 + 20.25])
            scale([1.4, park_detent_depth, 1.4])
            sphere(r = 1.0, $fn = 32);
    }

    // 7. Bottom Stacking Pegs (tightened 0.12mm radial clearance, 1.3mm height for zero side-to-side wobble)
    for (x = [-width/2 + 15, width/2 - 15]) {
        for (y = [-depth/2 + 15, depth/2 - 15]) {
            translate([x, y, -height/2 - (dimple_depth - 0.1)])
                cylinder(h=dimple_depth - 0.1 + 0.05, r1=dimple_r_inner - 0.12, r2=dimple_r_outer - 0.12, $fn=64); 
        }
    }

    // 8. Straight V-Rails (Bump-Free Glide) + Top Ceiling Front Pull-Out Stops
    intersection() {
        cube([width, depth, height], center=true);
        union() {
            for (i = [0 : num_drawers - 1]) {
                bay_center_x = -width/2 + wall + (bay_w/2) + i * (bay_w + wall);
                for (side = [-1, 1]) {
                    rail_x = bay_center_x + side * (bay_w/2);
                    // Front setback 6.5mm behind shell face (clears 2.4mm faceplate + 2.0mm ungrooved drawer front + 1.6mm travel + 0.5mm margin)
                    // Rear end seats directly on inner 2.5mm back wall (+depth/2 - 2.5) for zero-overhang back-wall printing
                    translate([rail_x, 2.0, 0])
                        rotate([0, 45, 0])
                        cube([2.6, depth - 9.0, 2.6], center=true);
                }

                // 1.25mm ramped front ceiling stop lip (45-deg self-supporting ramp on +Y side for back-wall printing)
                hull() {
                    translate([bay_center_x, -depth/2 + 8, height/2 - wall - 0.55])
                        cube([max(12, bay_w - 14), 2.4, 1.40], center=true);
                    translate([bay_center_x, -depth/2 + 10.45, height/2 - wall + 0.05])
                        cube([max(12, bay_w - 14), 0.2, 0.2], center=true);
                }
            }
        }
    }
}

// Rotate 180° around Z so shell bottom (stacking pegs) faces +Y (Back of Bambu plate -> hides Z-seam on underside)
rotate([0, 0, 180])
    rotate([-90, 0, 0])
    bench_shell();
`;
}

/**
 * 2. GENERATE DRAWER (.scad)
 * Includes Method 2 horizontal hard-pull stop, rear snap-lock pocket,
 * permanent internal divider grid, and flush faceplate with slide-in U-track.
 */
export function generateBenchDrawerSCAD({
    width = 200,
    depth = 150,
    height = 50,
    numDrawers = 2,
    divCols = 1,
    divRows = 3,
} = {}) {
    return `// ==========================================
// THE BENCH MATRIX V2 - DRAWER (1/${numDrawers} Width | ${divCols}x${divRows} Grid)
// ==========================================

/* [Drawer Customization] */
shell_w = ${width};  
shell_d = ${depth};  
shell_h = ${height};  
num_drawers = ${numDrawers}; 
div_cols = ${divCols};    
div_rows = ${divRows};    

/* [Hidden] */
wall = 2.4;
bay_w = (shell_w - (wall * (num_drawers + 1))) / num_drawers;
face_w = bay_w - 0.4; // Framed cleanly inside each individual bay! 

drawer_w = bay_w - 0.8;
drawer_d = shell_d - (wall * 2) - 1.7; // Trimmed 1.3mm for flush 2.5mm shell back wall
drawer_h = shell_h - (wall * 2) - 1.2;
d_wall = 3.6; 
inner_wall = 1.68; // Exact 4x 0.42mm line width for solid gap-free Bambu walls

track_w = min(80, face_w - 12);
track_h = 16;
track_depth = 5;

module fm_hex_f_2d(s = 12) {
    r = s / 2;
    ring_w = max(0.85, s * 0.085);
    difference() {
        rotate([0, 0, 30]) circle(r = r, $fn = 6);
        rotate([0, 0, 30]) circle(r = r - ring_w, $fn = 6);
    }
    scale([s / 20, s / 20])
    polygon(points = [
        [-3.4, -5.6], [-1.0, -5.6], [-1.0, -1.1], [3.2, -1.1],
        [3.8,  1.2], [-1.0,  1.2], [-1.0,  3.3], [4.6,  3.3],
        [5.4,  5.6], [-3.4,  5.6]
    ]);
}

module drawer() {
    difference() {
        translate([0, 0, drawer_h/2])
            cube([drawer_w, drawer_d, drawer_h], center=true);
        
        translate([0, 0, drawer_h/2 + 2.4])
            cube([drawer_w - (d_wall*2), drawer_d - 4.8, drawer_h], center=true);
            
            for (side = [-1, 1]) {
            translate([side * (drawer_w/2), 0, drawer_h/2])
                rotate([0, 45, 0])
                cube([3.1, drawer_d - 4, 3.1], center=true);

            // Rear-corner air-vent channel so trapped air vents when closing
            translate([side * (drawer_w/2 - 1.2), drawer_d/2 - 1.5, drawer_h/2])
                cube([2.4, 3.2, drawer_h - 4], center=true);
        }

        // Exterior Rear 8x2mm Magnet Pocket (8.2mm dia x 1.85mm deep -> 0.55mm skin)
        translate([0, drawer_d/2 + 0.05, drawer_h/2])
            rotate([90, 0, 0])
            cylinder(h = 1.85, d = 8.2, $fn = 48);

        // Signature Hex-F Emblem debossed 0.45mm into drawer underside (1.95mm solid floor remaining)
        translate([0, 0, -0.05])
            linear_extrude(0.50)
            mirror([1, 0, 0])
            fm_hex_f_2d(12);
    }
    
    
    inner_w = drawer_w - (d_wall * 2);
    inner_d = drawer_d - 4.8;
    div_h = drawer_h - 2.4 - 2.0; 
    
    // Embed dividers 0.6mm into outer walls and 0.4mm into floor so T-junctions fuse cleanly with zero coplanar seams
    if (div_cols > 1) {
        for (c = [1 : div_cols - 1]) {
            div_x = -inner_w/2 + c * (inner_w / div_cols);
            translate([div_x, 0, 2.0 + (div_h + 0.4)/2])
                cube([inner_wall, inner_d + 1.2, div_h + 0.4], center=true);
        }
    }
    
    if (div_rows > 1) {
        for (r = [1 : div_rows - 1]) {
            div_y = -inner_d/2 + r * (inner_d / div_rows);
            translate([0, div_y, 2.0 + (div_h + 0.4)/2])
                cube([inner_w + 1.2, inner_wall, div_h + 0.4], center=true);
        }
    }
    
    // 3. Flush-Bottom Front Faceplate, Flush Top Label & Sleek Tactical Lower Pull
    // Zero overhangs / zero supports — flush label at top, low-profile chamfered pull at bottom!
    face_h = drawer_h;
    translate([0, -drawer_d/2 - 1.2, face_h/2]) {
        // Main Front Faceplate (Bottom sits flush at Z = 0 on the print bed)
        cube([face_w, 2.4, face_h], center=true);

        // Local origin at front face of faceplate, Z = 0
        translate([0, -1.2, -face_h/2]) {
            // A. Flush Upper Label U-Channel (3.6mm slim profile for 1.2mm label plates)
            lbl_h = 15.0;
            lbl_d = 3.6;
            lbl_z = face_h - lbl_h; // Flush with top of faceplate (leaves ~14.8mm below on 35mm Trace)
            difference() {
                hull() {
                    translate([0, -lbl_d/2, lbl_z + lbl_h/2])
                        cube([track_w, lbl_d, lbl_h], center=true);
                    // Crisp 2.5mm 45-deg self-supporting bottom chamfer (stays well above finger pull)
                    translate([0, -0.4, lbl_z - 2.5])
                        cube([track_w, 0.8, 0.8], center=true);
                }
                // Inner Slide-In Label Slot (1.38mm snug friction-fit depth for 1.2mm plate, open top)
                translate([0, -lbl_d/2 - 0.1, lbl_z + lbl_h/2 + 1.4])
                    cube([track_w - 4.0, 1.38, lbl_h], center=true);
                // Front Viewing Window
                translate([0, -lbl_d, lbl_z + lbl_h/2 + 1.4])
                    cube([track_w - 8.0, 2.4, lbl_h], center=true);
            }

            // B. Slim Ergonomic Finger Pull (8.5mm deep, 45-deg chamfered lip)
            pull_w = min(track_w * 0.78, max(24, face_w - 22));
            pull_d = 8.5;
            union() {
                // Slim tapered base (Z = 0..2.8mm)
                hull() {
                    translate([0, -0.4, 1.4])
                        cube([pull_w, 0.8, 2.8], center=true);
                    translate([0, -pull_d + 1.2, 1.4])
                        cube([pull_w - 6.0, 2.4, 2.8], center=true);
                }
                // Compact fingertip catch lip (Z = 2.8..5.4mm)
                hull() {
                    translate([0, -pull_d + 1.2, 4.1])
                        cube([pull_w - 6.0, 2.4, 2.6], center=true);
                    translate([0, -pull_d + 1.8, 3.1])
                        cube([pull_w - 4.0, 1.2, 0.7], center=true);
                }
            }
        }
    }

    // 4. Mated Rear-Top Pull-Out Catch Tab (0.55mm vertical-front stop + 20-deg rear insertion ramp, engages 1.25mm shell ceiling lip)
    catch_w = min(18, max(10, drawer_w - 20));
    hull() {
        translate([0, drawer_d/2 - 1.2, drawer_h - 0.1])
            cube([catch_w, 2.4, 0.2], center=true);
        translate([0, drawer_d/2 - 1.8, drawer_h + 0.50])
            cube([catch_w, 1.2, 0.1], center=true);
    }
}

drawer();
`;
}

/**
 * 3. GENERATE INTERCHANGEABLE TOP LID (.scad)
 * Supports Style 1 (Stackable Worktop), Style 2 (4-Bin Organizer), Style 3 (Folding Carry Handle).
 */
export function generateBenchLidSCAD({
    width = 200,
    depth = 150,
    lidH = 18,
    lidStyle = 3,
    showHandle = true,
} = {}) {
    return `// ==========================================
// THE BENCH MATRIX V2 - TOP LID (Style ${lidStyle})
// ==========================================

/* [Lid Options] */
width = ${width};  
depth = ${depth};  
lid_h = ${lidH};   
lid_style = ${lidStyle}; // 1 = Worktop, 2 = Organizer, 3 = Carry Handle
show_handle = ${showHandle ? "true" : "false"}; 

/* [Hidden] */
wall = 2.4; 
dimple_r_outer = 4.5;
dimple_r_inner = 2.5; 
dimple_depth = 1.4; 

latch_w = 17;         // Exact gap for 16.0mm latch + M3x30mm self-tapping screw
ear_t_bot = 6.5;      // Bottom ear thickness (holds 5.0mm self-tapping bite)
ear_t_top = 10.5;     // Top ear thickness (4.0mm counterbore + 8.0mm seat)
latch_boss_t = 8.5;   // Outward reach of hinge ears from box wall
latch_cut_d = 6.0;    // Depth of the cutout for the latch
hole_offset_x = 4.8;  // M3 screw centerline (1.4mm open air behind latch pivot)
latch_offsets = (depth >= 180) ? [-depth * 0.25, depth * 0.25] : [0]; // Auto dual side latches on deep builds (>= 180mm)

module bench_lid() {
    difference() {
        union() {
            cube([width, depth, lid_h], center=true);

            // OPTION A: Support-Free External M3x30mm Hinge Ears
            for (side = [-1, 1], lo = latch_offsets) {
                // Bottom Ear (+Y side)
                hull() {
                    translate([side * (width/2 + latch_boss_t/2), -lo + latch_w/2 + ear_t_bot/2, 0])
                        cube([latch_boss_t, ear_t_bot, lid_h], center=true);
                    translate([side * (width/2 + 0.1), -lo + latch_w/2 + ear_t_bot + latch_boss_t, 0])
                        cube([0.2, 0.2, lid_h], center=true);
                }
                // Top Ear (-Y side)
                hull() {
                    translate([side * (width/2 + latch_boss_t/2), -lo - latch_w/2 - ear_t_top + 2.75, -lid_h/2 + 8])
                        cube([latch_boss_t, 5.5, 14], center=true);
                    translate([side * (width/2 + 0.1), -lo - latch_w/2, -lid_h/2 + 8])
                        cube([0.2, 0.2, 14], center=true);
                    translate([side * (width/2 + 0.1), -lo - latch_w/2 - ear_t_top, -lid_h/2 + 8])
                        cube([0.2, 0.2, 14], center=true);
                }
            }
        }

        // Clean M3x30mm Clearance Bore, Counterbore & Self-Tapping Blind Socket
        for (side = [-1, 1], lo = latch_offsets) {
            translate([side * (width/2 + hole_offset_x), -lo - latch_w/2 - ear_t_top/2, -lid_h/2 + 8])
                rotate([90, 0, 0])
                cylinder(h = ear_t_top + 4, r = 1.8, center=true, $fn=32);

            translate([side * (width/2 + hole_offset_x), -lo - latch_w/2 - ear_t_top + 0.5, -lid_h/2 + 8])
                rotate([90, 0, 0])
                cylinder(h = 5.0, r = 3.0, center=true, $fn=32);

            translate([side * (width/2 + hole_offset_x), -lo + latch_w/2 + 2.75, -lid_h/2 + 8])
                rotate([90, 0, 0])
                cylinder(h = 5.5, r = 1.35, center=true, $fn=32);
        }
        
        if (lid_style == 1) {
            for (x = [-width/2 + 15, width/2 - 15]) {
                for (y = [-depth/2 + 15, depth/2 - 15]) {
                    translate([x, y, lid_h/2 - dimple_depth + 0.01])
                        cylinder(h=dimple_depth, r1=dimple_r_inner, r2=dimple_r_outer, $fn=64);
                }
            }
        }
        
        if (lid_style == 2) {
            tray_d = 10;
            translate([0, -depth/4 - 2, lid_h/2])
            hull() {
                cube([width - 20, depth/2 - 12, 0.1], center=true);
                translate([0, 0, -tray_d])
                    cube([width - 20 - (tray_d*2), depth/2 - 12 - (tray_d*2), 0.1], center=true);
            }
                
            bin_w = (width - 28) / 3;
            for (b = [-1, 0, 1]) {
                translate([b * (bin_w + 4), depth/4 + 2, lid_h/2])
                hull() {
                    cube([bin_w, depth/2 - 12, 0.1], center=true);
                    translate([0, 0, -tray_d])
                        cube([bin_w - (tray_d*2), depth/2 - 12 - (tray_d*2), 0.1], center=true);
                }
            }
        }
        
        if (lid_style == 3) {
            pocket_d = 5.0;
            translate([0, 0, lid_h/2])
            hull() {
                cube([130, 44, 0.1], center=true);
                translate([0, 0, -pocket_d])
                    cube([120, 34, 0.1], center=true);
            }
        }
    }
    
    if (lid_style == 3) {
        pocket_d = 5.0;
        for (side = [-1, 1]) {
            difference() {
                translate([side * 44, 0, lid_h/2 - pocket_d])
                hull() {
                    cube([16, 32, 0.1], center=true); 
                    translate([0, 0, 14])
                        cube([16, 18, 4], center=true); 
                }
                
                translate([side * 44, 0, lid_h/2 + 6])
                    rotate([0, 90, 0])
                    cylinder(h = 24, r = 1.45, center=true, $fn=32);
            }
        }
    }
    
    for (x = [-width/2 + 15, width/2 - 15]) {
        for (y = [-depth/2 + 15, depth/2 - 15]) {
            translate([x, y, -lid_h/2 - (dimple_depth - 0.1)])
                cylinder(h=dimple_depth - 0.1 + 0.05, r1=dimple_r_inner - 0.12, r2=dimple_r_outer - 0.12, $fn=64); 
        }
    }
}

module carry_handle() {
    // 11.6mm thick (+/-5.8mm around screw axis at Z = lid_h/2 + 6.0) so handle lays dead-flat at +/-90 deg on either side!
    // Sweeping rounded inner arch (no 90-deg corner dig), wider 20mm-spaced finger scallops, and 2.0mm 45-deg comfort bevels on BOTH faces (zero supports!).
    h_thick = 11.6;
    chamf = 2.0;
    difference() {
        union() {
            hull() {
                for (side = [-1, 1]) {
                    translate([side * 52, 30, 0])
                        cylinder(h = h_thick, r = 8, center=true, $fn=64);
                    translate([side * 52, 0, 0])
                        cylinder(h = h_thick, r = 7, center=true, $fn=64);
                }
            }
        }
        
        // Sweeping Rounded Center Finger Opening (clears lid pillars with smooth R=9mm arch -> eliminates sharp 90-deg inner corner)
        hull() {
            for (side = [-1, 1]) {
                translate([side * 34.5, 14.5, 0])
                    cylinder(h = h_thick + 6, r = 9.0, center=true, $fn=48);
                translate([side * 42.5, -10, 0])
                    cylinder(h = h_thick + 6, r = 9.0, center=true, $fn=48);
            }
        }
        // 45-deg Top & Bottom Comfort Bevels along the Sweeping Inner Arch (support-free!)
        for (z_dir = [-1, 1]) {
            hull() {
                for (side = [-1, 1]) {
                    translate([side * 34.5, 14.5, z_dir * (h_thick/2 - chamf/2)])
                        cylinder(h = chamf + 0.2, r1 = z_dir > 0 ? 9.0 : 9.0 + chamf, r2 = z_dir > 0 ? 9.0 + chamf : 9.0, center=true, $fn=48);
                    translate([side * 42.5, -10, z_dir * (h_thick/2 - chamf/2)])
                        cylinder(h = chamf + 0.2, r1 = z_dir > 0 ? 9.0 : 9.0 + chamf, r2 = z_dir > 0 ? 9.0 + chamf : 9.0, center=true, $fn=48);
                }
            }
        }
        
        for (side = [-1, 1]) {
            // Deepened Pillar Swing Cutout (X = +/-35.5..+/-52.5, clears sloped pillar base up to Y=+15.0mm for zero-collision +/-90 deg fold)
            translate([side * 44, 0.5, 0])
                cube([17.0, 29.0, h_thick + 6], center=true);
                
            // M3 Pivot Clearance Bore (3.3mm dia through outer cheek)
            translate([side * 55, 0, 0])
                rotate([0, 90, 0])
                cylinder(h = 16, r = 1.65, center=true, $fn=32);

            // Countersunk / Counterbored M3 Screw Head Pocket (6.4mm dia x 3.4mm deep from outer face at X = +/-59..60mm)
            translate([side * 58.5, 0, 0])
                rotate([0, 90, 0])
                cylinder(h = 4.6, r = 3.2, center=true, $fn=32);
            translate([side * 55.7, 0, 0])
                rotate([0, side * 90, 0])
                cylinder(h = 1.6, r1 = 1.65, r2 = 3.2, center=true, $fn=32);
        }
        
        // Wider Ergonomic Finger Scallops (20mm spacing, R=10.5mm) + 2.0mm 45-deg Comfort Bevels on BOTH Faces!
        for (fg = [-30, -10, 10, 30]) {
            translate([fg, 14.5, 0])
                cylinder(h = h_thick + 6, r = 10.5, center=true, $fn=64);
            for (z_dir = [-1, 1]) {
                translate([fg, 14.5, z_dir * (h_thick/2 - chamf/2)])
                    cylinder(h = chamf + 0.2, r1 = z_dir > 0 ? 10.5 : 10.5 + chamf, r2 = z_dir > 0 ? 10.5 + chamf : 10.5, center=true, $fn=64);
            }
        }
    }
}

// Rotate 180° around Z so lid underside faces +Y (Back of Bambu plate -> hides Z-seam on underside)
rotate([0, 0, 180])
    rotate([-90, 0, 0])
    bench_lid();

if (lid_style == 3 && show_handle) {
    translate([0, -65, 5.8])
        carry_handle();
}
`;
}

/**
 * 4. GENERATE CAM-LATCH (.scad)
 * Prints flat on its side for continuous perimeter loop strength,
 * includes stow-up parking notches and thumb-pull lever.
 */
export function generateBenchLatchSCAD({
    latchW = 16.4,
    pivotToHook = 13.6,
    toothBite = 0.20,
    spineR = 1.5,
    tabReach = 10.5,
    parkDetentDepth = 0.45,
} = {}) {
    return `// ==========================================
// THE BENCH MATRIX V2 - FINGERTIP CAM LATCH
// ==========================================

/* [Latch Dimensions & Tuning] */
latch_w = ${latchW};          // Axial width (0.6mm total clearance inside 17.0mm ear gap)
pivot_to_hook = ${pivotToHook};   // Tensioned span from M3 pin to Catch Hook
tooth_bite = ${toothBite};        // Snap-over lock interference past 0.45mm barb (0.15=light, 0.20=crisp tight lock, 0.28=firm)
spine_r = ${spineR};              // Spine half-thickness (1.5 -> 3.0mm flexible PETG spring spine)
tab_reach = ${tabReach};          // Outward thumb-lever reach from pivot (zero extra vertical height)
park_detent_depth = ${parkDetentDepth}; // Matches shell parking dome depth (0.45mm)

/* [Hidden] */
$fn = 64;

module bench_latch() {
    tooth_y = -12.65 + tooth_bite; // Seats just 0.25mm below -12.20mm catch bar (eliminates vertical tier rattle)
    difference() {
        union() {
            linear_extrude(height = latch_w, center = true) {
                union() {
                    // Upper pivot boss & angled neck stepping outward to clear the 6.5mm shell catch hook (+1.7mm past pivot)
                    hull() {
                        circle(r = 3.4);
                        translate([3.5, -6.0]) circle(r = spine_r);
                    }
                    // Flexible 3.0mm outer spine (inner face at X=+2.0mm clears +1.7mm catch barb by 0.3mm)
                    hull() {
                        translate([3.5, -6.0]) circle(r = spine_r);
                        translate([3.6, -pivot_to_hook - 1.0]) circle(r = 1.6);
                    }
                    // Mated upward-pointing locking tooth (0.20mm snap-over past 0.45mm barb + ~26-deg release cam ramp)
                    polygon(points = [
                        [2.2, -13.10],
                        [0.8, -13.10],
                        [-0.5, tooth_y],
                        [-2.4, tooth_y],
                        [-2.4, -14.0],
                        [1.8, -15.8],
                        [4.8, -14.4]
                    ]);
                    // Extended ergonomic thumb-pull shelf (total vertical reach 16.4mm -> clears 35mm Trace stowed/closed latches)
                    hull() {
                        translate([3.6, -pivot_to_hook - 1.0]) circle(r = 1.6);
                        translate([tab_reach, -pivot_to_hook - 1.1]) circle(r = 1.6);
                    }
                }
            }
            // Tapered collar that tucks into the 45-deg top ear (1.9mm height leaves ~1.4mm axial play to smoothly hop parking detent)
            translate([0, 0, latch_w / 2])
                cylinder(h = 1.9, r1 = 2.6, r2 = 2.0, $fn = 32);
        }

        // M3 pivot clearance bore (3.8mm dia for zero-bind rotation, clears full tapered collar)
        cylinder(h = latch_w + 10, r = 1.9, center = true);

        // Generous inner pocket clearing the 0.45mm outer barb (X = -0.3..+2.1mm, Y = -8.85..-12.85mm)
        translate([0.9, -10.85, 0])
            cube([2.4, 4.0, latch_w + 2], center = true);

        // Tactile finger grip grooves along outer spine
        for (gy = [-6.0, -9.0, -12.0]) {
            translate([3.5 + spine_r + 0.35, gy, 0])
                cylinder(h = latch_w + 2, r = 0.55, center = true);
        }

        // Mated shallow parking detent dimple on Bottom-Ear face (R = 12.45mm from pivot, matches shell 0.45mm dome cleanly)
        translate([3.3, -12.0, -latch_w / 2])
            scale([1.6, 1.6, park_detent_depth + 0.25])
            sphere(r = 1.0, $fn = 32);
    }
}

// Left-side latch
translate([0, 0, latch_w / 2])
    bench_latch();

// Right-side latch (mirrored in X so collar stays on top for support-free printing; parametric spacing clears thumb tabs)
translate([tab_reach * 2 + 12, 0, latch_w / 2])
    mirror([1, 0, 0])
    bench_latch();
`;
}

/**
 * 5. GENERATE SLIDE-IN EMBOSSED LABEL PLATES (.scad)
 * Automatically lays out all custom user labels flat on the build plate
 * with base = Shell color and embossed text = Drawer color.
 */
export function generateBenchLabelSCAD({
    labelsList = ["FASTENERS"],
    width = 200,
    numDrawers = 2,
    fontSize = 6.5,
    shellColorHex = "#222222",
    drawerColorHex = "#F6C129",
} = {}) {
    const wall = 2.4;
    const calcPlateW = (nBays) => {
        const b = Math.max(1, Number(nBays) || numDrawers);
        const bayW = (width - wall * (b + 1)) / b;
        const faceW = bayW - 0.4;
        const trackW = Math.min(80, faceW - 12);
        return Number((trackW - 4.25).toFixed(2)); // Snug 0.25mm width clearance inside track_w - 4.0 slot
    };
    const defaultPlateW = calcPlateW(numDrawers);

    const parsedLabels = (labelsList || [])
        .map((item) => {
            if (item && typeof item === "object") {
                const txt = String(item.text || "").trim();
                return txt ? { text: txt, plateW: calcPlateW(item.bays) } : null;
            }
            const txt = String(item || "").trim();
            return txt ? { text: txt, plateW: defaultPlateW } : null;
        })
        .filter(Boolean);
    const finalLabels = parsedLabels.length > 0 ? parsedLabels : [{ text: "SAMPLE LABEL", plateW: defaultPlateW }];
    const maxPlateW = Math.max(...finalLabels.map((l) => l.plateW));
    const scadArrayStr = `[${finalLabels.map((l) => `"${l.text.replace(/"/g, '\\"')}"`).join(", ")}]`;
    const scadWidthsStr = `[${finalLabels.map((l) => l.plateW).join(", ")}]`;

    return `// ==========================================
// THE BENCH MATRIX V2 - SLIDE-IN EMBOSSED LABELS (${finalLabels.length} PLATES)
// Base Color (Shell) : ${shellColorHex}
// Text Color (Drawer): ${drawerColorHex}
// ==========================================

plate_w = ${defaultPlateW};
max_plate_w = ${maxPlateW};
plate_h = 13.0;
plate_t = 1.2; // Slim backer plate thickness (Shell color, matches 1.6mm drawer U-slot)
text_h  = 0.6; // Embossed text height (Drawer color)

labels = ${scadArrayStr};
label_widths = ${scadWidthsStr};

for (i = [0 : len(labels) - 1]) {
    col = i % 2;
    row = floor(i / 2);
    lw = label_widths[i];
    
    translate([col * (max_plate_w + 8), -row * (plate_h + 6), 0]) {
        // 1. Flat Removable Backer Plate (Shell Color)
        color("${shellColorHex}")
        translate([0, 0, plate_t/2])
            cube([lw, plate_h, plate_t], center=true);
            
        // 2. Embossed Text (Drawer Color)
        color("${drawerColorHex}")
        translate([0, 0, plate_t])
            linear_extrude(height = text_h)
            text(labels[i], size = ${fontSize}, font = "Liberation Sans:style=Bold", halign = "center", valign = "center");
    }
}
`;
}
/**
 * 6. GENERATE FULL MULTI-COLOR PRODUCTION ASSEMBLY (.scad)
 * Lays out all configured shells, custom-divided drawers, lid, handle,
 * cam-latches, and embossed labels with user-selected hex colors preserved.
 * Supports per-tier bay counts via tierBays (e.g. [3, 1] for 3 bays bottom, 1 bay top).
 */
export function generateBenchFullAssemblySCAD({
    width = 200,
    depth = 150,
    height = 50,
    tiers = 2,
    numDrawers = 2,
    tierBays = [],
    lidStyle = 2,
    drawerConfigs = [], // Array of { rows, cols } for every drawer across all tiers
    labelsList = [],
    shellColorHex = "#222222",
    drawerColorHex = "#9E8569",
    latchColorHex = "#F36B21",
} = {}) {
    const wall = 2.4;
    const resolvedTierBays = Array.from({ length: Math.max(0, tiers) }, (_, t) => {
        const v = Array.isArray(tierBays) && tierBays[t] ? Number(tierBays[t]) : numDrawers;
        return Math.max(1, Math.min(3, v || numDrawers));
    });
    const drawerStarts = [];
    let accDrawers = 0;
    for (let t = 0; t < resolvedTierBays.length; t++) {
        drawerStarts.push(accDrawers);
        accDrawers += resolvedTierBays[t];
    }
    const totalDrawers = accDrawers;
    const latchesPerSide = depth >= 180 ? 2 : 1;
    const totalLatches = (tiers + (lidStyle > 0 ? 1 : 0)) * 2 * latchesPerSide;
    const scadTierBaysArray = `[${resolvedTierBays.join(", ")}]`;
    const scadDrawerStartsArray = `[${drawerStarts.join(", ")}]`;

    const calcPlateW = (nBays) => {
        const b = Math.max(1, Number(nBays) || numDrawers);
        const bayW = (width - wall * (b + 1)) / b;
        const faceW = bayW - 0.4;
        const trackW = Math.min(80, faceW - 12);
        return Number((trackW - 4.25).toFixed(2));
    };

    // Format per-drawer [rows, cols] array for OpenSCAD
    const paddedConfigs = [];
    for (let i = 0; i < Math.max(1, totalDrawers); i++) {
        const cfg = drawerConfigs[i] || { rows: 3, cols: 1 };
        paddedConfigs.push(`[${cfg.rows || 3}, ${cfg.cols || 1}]`);
    }
    const scadDrawerGridArray = `[${paddedConfigs.join(", ")}]`;

    // Format non-empty labels (supports strings or { text, bays } objects)
    const parsedLabels = (labelsList || [])
        .map((item) => {
            if (item && typeof item === "object") {
                const txt = String(item.text || "").trim();
                return txt ? { text: txt, plateW: calcPlateW(item.bays) } : null;
            }
            const txt = String(item || "").trim();
            return txt ? { text: txt, plateW: calcPlateW(numDrawers) } : null;
        })
        .filter(Boolean);
    const scadLabelsArray =
        parsedLabels.length > 0
            ? `[${parsedLabels.map((l) => `"${l.text.replace(/"/g, '\\"')}"`).join(", ")}]`
            : `[]`;
    const scadLabelWidthsArray =
        parsedLabels.length > 0
            ? `[${parsedLabels.map((l) => l.plateW).join(", ")}]`
            : `[]`;

    return `// ============================================================================
// THE BENCH MATRIX V2 - COMPLETE MULTI-COLOR PRODUCTION ASSEMBLY
// Shells & Lid Color : ${shellColorHex}
// Drawers Color      : ${drawerColorHex}
// Latches & Accents  : ${latchColorHex}
// ============================================================================

/* [Assembly Configuration] */
layout_mode = "print_plate"; // "print_plate" (Flat for 3MF Slicing) or "stacked" (3D Preview)
width = ${width};
depth = ${depth};
height = ${height};
tiers = ${tiers};
num_drawers = ${numDrawers};
tier_bays = ${scadTierBaysArray};       // Per-tier bay count (bottom Tier 1 -> top Tier N)
drawer_starts = ${scadDrawerStartsArray}; // Cumulative drawer_grids offset per tier
lid_style = ${lidStyle}; // 0 = No Lid, 1 = Worktop, 2 = Organizer, 3 = Carry Handle
lid_h = 18;

shell_color  = "${shellColorHex}";
drawer_color = "${drawerColorHex}";
latch_color  = "${latchColorHex}";

drawer_grids = ${scadDrawerGridArray};
labels_list  = ${scadLabelsArray};
label_widths = ${scadLabelWidthsArray};

/* [Hidden] */
$fn = 48;
wall = 2.4;
dimple_r_outer = 4.5;
dimple_r_inner = 2.5;
dimple_depth = 1.4;

latch_w = 17;         // Exact gap for 16.0mm latch + M3x30mm self-tapping screw
ear_t_bot = 6.5;      // Bottom ear thickness (holds 5.0mm self-tapping bite)
ear_t_top = 10.5;     // Top ear thickness (4.0mm counterbore + 8.0mm seat)
latch_boss_t = 8.5;   // Outward reach of hinge ears from box wall
hole_offset_x = 4.8;  // M3 screw centerline (1.4mm open air behind latch pivot)
latch_offsets = (depth >= 180) ? [-depth * 0.25, depth * 0.25] : [0]; // Auto dual side latches on deep builds (>= 180mm)
park_detent_depth = 0.45; // Stowed latch detent dome protrusion (0.35=light, 0.45=crisp)

bay_w = (width - (wall * (num_drawers + 1))) / num_drawers;
face_w = bay_w - 0.4;
drawer_w = bay_w - 0.8;
drawer_d = depth - (wall * 2) - 1.7; // Trimmed 1.3mm for flush 2.5mm shell back wall
drawer_h = height - (wall * 2) - 1.2;
d_wall = 3.6;
inner_wall = 1.68; // Exact 4x 0.42mm line width for solid gap-free Bambu walls
track_w = min(80, face_w - 12);
track_h = 16;
track_depth = 5;
plate_w = track_w - 4.25; // Snug 0.25mm width clearance inside track_w - 4.0 slot

// Reusable Field Matrix Hex-F + FIELD-MATRIX.CA Brand Modules (zero supports, PEI-facing deboss)
module fm_hex_f_2d(s = 12) {
    r = s / 2;
    ring_w = max(0.85, s * 0.085);
    difference() {
        rotate([0, 0, 30]) circle(r = r, $fn = 6);
        rotate([0, 0, 30]) circle(r = r - ring_w, $fn = 6);
    }
    scale([s / 20, s / 20])
    polygon(points = [
        [-3.4, -5.6], [-1.0, -5.6], [-1.0, -1.1], [3.2, -1.1],
        [3.8,  1.2], [-1.0,  1.2], [-1.0,  3.3], [4.6,  3.3],
        [5.4,  5.6], [-3.4,  5.6]
    ]);
}

module fm_brand_backplate_2d() {
    translate([-30, 0]) fm_hex_f_2d(8.6);
    translate([-22, 0])
        text("FIELD-MATRIX.CA", size = 4.2, font = "Liberation Sans:style=Bold", halign = "left", valign = "center");
}

// --- 1. SHELL MODULE ---
module bench_shell(n_bays = num_drawers) {
    bay_w = (width - (wall * (n_bays + 1))) / n_bays;
    difference() {
        union() {
            cube([width, depth, height], center=true);
            // 2. OPTION A: Support-Free External M3x30mm Hinge Ears
            for (side = [-1, 1], lo = latch_offsets) {
                hull() {
                    translate([side * (width/2 + latch_boss_t/2), -lo + latch_w/2 + ear_t_bot/2, -height/2 + 12])
                        cube([latch_boss_t, ear_t_bot, 22], center=true);
                    translate([side * (width/2 + 0.1), -lo + latch_w/2 + ear_t_bot + latch_boss_t, -height/2 + 12])
                        cube([0.2, 0.2, 22], center=true);
                }
                hull() {
                    translate([side * (width/2 + latch_boss_t/2), -lo - latch_w/2 - ear_t_top + 2.75, -height/2 + 8])
                        cube([latch_boss_t, 5.5, 14], center=true);
                    translate([side * (width/2 + 0.1), -lo - latch_w/2, -height/2 + 8])
                        cube([0.2, 0.2, 14], center=true);
                    translate([side * (width/2 + 0.1), -lo - latch_w/2 - ear_t_top, -height/2 + 8])
                        cube([0.2, 0.2, 14], center=true);
                }
            }
        }
        for (i = [0 : n_bays - 1]) {
            bay_center_x = -width/2 + wall + (bay_w/2) + i * (bay_w + wall);
            translate([bay_center_x, -2.5, 0])
                cube([bay_w, depth, height - (wall*2)], center=true);
        }
        for (x = [-width/2 + 15, width/2 - 15]) {
            for (y = [-depth/2 + 15, depth/2 - 15]) {
                translate([x, y, height/2 - dimple_depth + 0.01])
                    cylinder(h=dimple_depth, r1=dimple_r_inner, r2=dimple_r_outer);
            }
        }
        // 4b. Recessed Bottom Silicone Foot Pockets (10.6mm dia x 1.2mm deep, inboard of stacking pegs)
        //     + Matching Top Relief Pockets (11.4mm dia x 1.9mm deep -> 0.5mm skin) so stacked tiers' silicone feet drop in with zero compression/bowing!
        for (x = [-width/2 + 32, width/2 - 32]) {
            for (y = [-depth/2 + 28, depth/2 - 28]) {
                translate([x, y, -height/2 - 0.05])
                    cylinder(h = 1.25, d = 10.6, $fn = 48);
                translate([x, y, height/2 - 1.9])
                    cylinder(h = 1.95, d = 11.4, $fn = 48);
            }
        }
            // 5. Clean M3x30mm Clearance Bore, Counterbore & Self-Tapping Blind Socket
            for (side = [-1, 1], lo = latch_offsets) {
                // 5a. Top Ear Clearance Bore (3.6mm dia so self-tapping threads slide freely)
                translate([side * (width/2 + hole_offset_x), -lo - latch_w/2 - ear_t_top/2, -height/2 + 8])
                    rotate([90, 0, 0])
                    cylinder(h = ear_t_top + 4, r = 1.8, center=true, $fn=32);

                // 5b. Top Ear Screw Head Counterbore (4.0mm deep, stops 8.0mm above latch gap)
                translate([side * (width/2 + hole_offset_x), -lo - latch_w/2 - ear_t_top + 0.5, -height/2 + 8])
                    rotate([90, 0, 0])
                    cylinder(h = 5.0, r = 3.0, center=true, $fn=32);

                // 5c. Bottom Ear Blind Self-Tapping Socket (2.7mm pilot, 5.5mm deep)
                translate([side * (width/2 + hole_offset_x), -lo + latch_w/2 + 2.75, -height/2 + 8])
                    rotate([90, 0, 0])
                    cylinder(h = 5.5, r = 1.35, center=true, $fn=32);
            }

            // 4c. Exterior Rear Magnet Pockets on Back Wall (+Y = depth/2, 8.2mm dia x 2.05mm deep -> flush 8x2mm magnet + 0.45mm skin)
            for (i = [0 : n_bays - 1]) {
                bay_center_x = -width/2 + wall + (bay_w/2) + i * (bay_w + wall);
                translate([bay_center_x, depth/2 + 0.05, 0])
                    rotate([90, 0, 0])
                    cylinder(h = 2.10, d = 8.2, $fn = 48);
            }

            // 4d. Subtle 0.5mm debossed Hex-F + FIELD-MATRIX.CA on exterior back wall (PEI-facing, clears all rear magnets!)
            translate([0, depth/2 - 0.50, -height/2 + 6.5])
                rotate([90, 0, 180])
                linear_extrude(0.55)
                fm_brand_backplate_2d();
        }
            // 6. Standalone Support-Free Top Catch Hook + Flat-Rib Parking Detent
            for (side = [-1, 1], lo = latch_offsets) {
                // Catch Hook with 1.0mm Recessed Locking Notch (45-deg self-supporting ramp on +Y underside for back-wall printing)
                hull() {
                    translate([side * (width/2 + 3.25), -lo, height/2 - 3.1])
                        cube([6.5, latch_w, 2.2], center=true);
                    translate([side * (width/2 + 0.1), -lo + latch_w/2 + 6.5, height/2 - 3.1])
                        cube([0.2, 0.2, 2.2], center=true);
                }
                hull() {
                    translate([side * (width/2 + 5.6), -lo, height/2 - 4.425])
                        cube([1.8, latch_w, 0.45], center=true);
                    translate([side * (width/2 + 4.7), -lo + latch_w/2 + 2.0, height/2 - 3.1])
                        cube([0.2, 0.2, 2.2], center=true);
                }
                // Smooth low-profile Parking Detent Dome on Bottom Ear (R = 12.41mm from M3 pivot, matches latch dimple at ~174° stowed)
                translate([side * (width/2 + hole_offset_x - 2.0), -lo + latch_w/2, -height/2 + 20.25])
                    scale([1.4, park_detent_depth, 1.4])
                    sphere(r = 1.0, $fn = 32);
            }
    for (x = [-width/2 + 15, width/2 - 15]) {
        for (y = [-depth/2 + 15, depth/2 - 15]) {
            translate([x, y, -height/2 - (dimple_depth - 0.1)])
                cylinder(h=dimple_depth - 0.1 + 0.05, r1=dimple_r_inner - 0.12, r2=dimple_r_outer - 0.12);
        }
    }
    intersection() {
        cube([width, depth, height], center=true);
        union() {
            for (i = [0 : n_bays - 1]) {
                bay_center_x = -width/2 + wall + (bay_w/2) + i * (bay_w + wall);
                for (side = [-1, 1]) {
                  rail_x = bay_center_x + side * (bay_w/2);
                  // Front setback 6.5mm behind shell face (clears 2.4mm faceplate + 2.0mm ungrooved drawer front + 1.6mm travel + 0.5mm margin)
                  // Rear end seats directly on inner 2.5mm back wall (+depth/2 - 2.5) for zero-overhang back-wall printing
                  translate([rail_x, 2.0, 0])
                      rotate([0, 45, 0])
                      cube([2.6, depth - 9.0, 2.6], center=true);
              }

              // 1.25mm ramped front ceiling stop lip (45-deg self-supporting ramp on +Y side for back-wall printing)
              hull() {
                  translate([bay_center_x, -depth/2 + 8, height/2 - wall - 0.55])
                      cube([max(12, bay_w - 14), 2.4, 1.40], center=true);
                  translate([bay_center_x, -depth/2 + 10.45, height/2 - wall + 0.05])
                      cube([max(12, bay_w - 14), 0.2, 0.2], center=true);
              }
          }
        }
    }
}

// --- 2. DRAWER MODULE ---
module drawer(div_rows = 3, div_cols = 1, n_bays = num_drawers) {
    bay_w = (width - (wall * (n_bays + 1))) / n_bays;
    face_w = bay_w - 0.4;
    drawer_w = bay_w - 0.8;
    track_w = min(80, face_w - 12);
    difference() {
        translate([0, 0, drawer_h/2]) cube([drawer_w, drawer_d, drawer_h], center=true);
        translate([0, 0, drawer_h/2 + 2.4]) cube([drawer_w - (d_wall*2), drawer_d - 4.8, drawer_h], center=true);

        for (side = [-1, 1]) {
            translate([side * (drawer_w/2), 0, drawer_h/2])
                rotate([0, 45, 0])
                cube([3.1, drawer_d - 4, 3.1], center=true);

            // Rear-corner air-vent channel so trapped air vents when closing
            translate([side * (drawer_w/2 - 1.2), drawer_d/2 - 1.5, drawer_h/2])
                cube([2.4, 3.2, drawer_h - 4], center=true);
        }

        // Exterior Rear 8x2mm Magnet Pocket (8.2mm dia x 1.85mm deep -> 0.55mm skin)
        translate([0, drawer_d/2 + 0.05, drawer_h/2])
            rotate([90, 0, 0])
            cylinder(h = 1.85, d = 8.2, $fn = 48);

        // Signature Hex-F Emblem debossed 0.45mm into drawer underside (1.95mm solid floor remaining)
        translate([0, 0, -0.05])
            linear_extrude(0.50)
            mirror([1, 0, 0])
            fm_hex_f_2d(12);
    }

    inner_w = drawer_w - (d_wall * 2);
    inner_d = drawer_d - 4.8;
    div_h = drawer_h - 2.4 - 2.0;
    // Embed dividers 0.6mm into outer walls and 0.4mm into floor so T-junctions fuse cleanly with zero coplanar seams
    if (div_cols > 1) {
        for (c = [1 : div_cols - 1]) {
            div_x = -inner_w/2 + c * (inner_w / div_cols);
            translate([div_x, 0, 2.0 + (div_h + 0.4)/2]) cube([inner_wall, inner_d + 1.2, div_h + 0.4], center=true);
        }
    }
    if (div_rows > 1) {
        for (r = [1 : div_rows - 1]) {
            div_y = -inner_d/2 + r * (inner_d / div_rows);
            translate([0, div_y, 2.0 + (div_h + 0.4)/2]) cube([inner_w + 1.2, inner_wall, div_h + 0.4], center=true);
        }
    }

    // 3. Flush-Bottom Front Faceplate, Flush Top Label & Sleek Tactical Lower Pull
    face_h = drawer_h;
    translate([0, -drawer_d/2 - 1.2, face_h/2]) {
        cube([face_w, 2.4, face_h], center=true);

        translate([0, -1.2, -face_h/2]) {
            lbl_h = 15.0;
            lbl_d = 3.6;
            lbl_z = face_h - lbl_h;
            difference() {
                hull() {
                    translate([0, -lbl_d/2, lbl_z + lbl_h/2])
                        cube([track_w, lbl_d, lbl_h], center=true);
                    translate([0, -0.4, lbl_z - 2.5])
                        cube([track_w, 0.8, 0.8], center=true);
                }
                translate([0, -lbl_d/2 - 0.1, lbl_z + lbl_h/2 + 1.4])
                    cube([track_w - 4.0, 1.38, lbl_h], center=true);
                translate([0, -lbl_d, lbl_z + lbl_h/2 + 1.4])
                    cube([track_w - 8.0, 2.4, lbl_h], center=true);
            }

            // B. Slim Ergonomic Finger Pull (8.5mm deep, 45-deg chamfered lip)
            pull_w = min(track_w * 0.78, max(24, face_w - 22));
            pull_d = 8.5;
            union() {
                // Slim tapered base (Z = 0..2.8mm)
                hull() {
                    translate([0, -0.4, 1.4])
                        cube([pull_w, 0.8, 2.8], center=true);
                    translate([0, -pull_d + 1.2, 1.4])
                        cube([pull_w - 6.0, 2.4, 2.8], center=true);
                }
                // Compact fingertip catch lip (Z = 2.8..5.4mm)
                hull() {
                    translate([0, -pull_d + 1.2, 4.1])
                        cube([pull_w - 6.0, 2.4, 2.6], center=true);
                    translate([0, -pull_d + 1.8, 3.1])
                        cube([pull_w - 4.0, 1.2, 0.7], center=true);
                }
            }
        }
    }

    // 4. Mated Rear-Top Pull-Out Catch Tab (0.55mm vertical-front stop + 20-deg rear insertion ramp, engages 1.25mm shell ceiling lip)
    catch_w = min(18, max(10, drawer_w - 20));
    hull() {
        translate([0, drawer_d/2 - 1.2, drawer_h - 0.1])
            cube([catch_w, 2.4, 0.2], center=true);
        translate([0, drawer_d/2 - 1.8, drawer_h + 0.50])
            cube([catch_w, 1.2, 0.1], center=true);
    }
}

// --- 3. TOP LID & HANDLE MODULES ---
module bench_lid() {
    difference() {
        union() {
            cube([width, depth, lid_h], center=true);

            // OPTION A: Support-Free External M3x30mm Hinge Ears
            for (side = [-1, 1], lo = latch_offsets) {
                // Bottom Ear (+Y side)
                hull() {
                    translate([side * (width/2 + latch_boss_t/2), -lo + latch_w/2 + ear_t_bot/2, 0])
                        cube([latch_boss_t, ear_t_bot, lid_h], center=true);
                    translate([side * (width/2 + 0.1), -lo + latch_w/2 + ear_t_bot + latch_boss_t, 0])
                        cube([0.2, 0.2, lid_h], center=true);
                }
                // Top Ear (-Y side)
                hull() {
                    translate([side * (width/2 + latch_boss_t/2), -lo - latch_w/2 - ear_t_top + 2.75, -lid_h/2 + 8])
                        cube([latch_boss_t, 5.5, 14], center=true);
                    translate([side * (width/2 + 0.1), -lo - latch_w/2, -lid_h/2 + 8])
                        cube([0.2, 0.2, 14], center=true);
                    translate([side * (width/2 + 0.1), -lo - latch_w/2 - ear_t_top, -lid_h/2 + 8])
                        cube([0.2, 0.2, 14], center=true);
                }
            }
        }

        // Clean M3x30mm Clearance Bore, Counterbore & Self-Tapping Blind Socket
        for (side = [-1, 1], lo = latch_offsets) {
            translate([side * (width/2 + hole_offset_x), -lo - latch_w/2 - ear_t_top/2, -lid_h/2 + 8])
                rotate([90, 0, 0])
                cylinder(h = ear_t_top + 4, r = 1.8, center=true, $fn=32);

            translate([side * (width/2 + hole_offset_x), -lo - latch_w/2 - ear_t_top + 0.5, -lid_h/2 + 8])
                rotate([90, 0, 0])
                cylinder(h = 5.0, r = 3.0, center=true, $fn=32);

            translate([side * (width/2 + hole_offset_x), -lo + latch_w/2 + 2.75, -lid_h/2 + 8])
                rotate([90, 0, 0])
                cylinder(h = 5.5, r = 1.35, center=true, $fn=32);
        }
        if (lid_style == 1) {
            for (x = [-width/2 + 15, width/2 - 15]) {
                for (y = [-depth/2 + 15, depth/2 - 15]) {
                    translate([x, y, lid_h/2 - dimple_depth + 0.01])
                        cylinder(h=dimple_depth, r1=dimple_r_inner, r2=dimple_r_outer);
                }
            }
        }
        if (lid_style == 2) {
            tray_d = 10;
            translate([0, -depth/4 - 2, lid_h/2]) hull() {
                cube([width - 20, depth/2 - 12, 0.1], center=true);
                translate([0, 0, -tray_d]) cube([width - 20 - (tray_d*2), depth/2 - 12 - (tray_d*2), 0.1], center=true);
            }
            bin_w = (width - 28) / 3;
            for (b = [-1, 0, 1]) {
                translate([b * (bin_w + 4), depth/4 + 2, lid_h/2]) hull() {
                    cube([bin_w, depth/2 - 12, 0.1], center=true);
                    translate([0, 0, -tray_d]) cube([bin_w - (tray_d*2), depth/2 - 12 - (tray_d*2), 0.1], center=true);
                }
            }
        }
        if (lid_style == 3) {
            pocket_d = 5.0;
            translate([0, 0, lid_h/2]) hull() {
                cube([130, 44, 0.1], center=true);
                translate([0, 0, -pocket_d]) cube([120, 34, 0.1], center=true);
            }
        }
    }
    if (lid_style == 3) {
        pocket_d = 5.0;
        for (side = [-1, 1]) {
            difference() {
                translate([side * 44, 0, lid_h/2 - pocket_d]) hull() {
                    cube([16, 32, 0.1], center=true);
                    translate([0, 0, 14]) cube([16, 18, 4], center=true);
                }
                translate([side * 44, 0, lid_h/2 + 6]) rotate([0, 90, 0]) cylinder(h = 24, r = 1.45, center=true);
            }
        }
    }
    for (x = [-width/2 + 15, width/2 - 15]) {
        for (y = [-depth/2 + 15, depth/2 - 15]) {
            translate([x, y, -lid_h/2 - (dimple_depth - 0.1)])
                cylinder(h=dimple_depth - 0.1 + 0.05, r1=dimple_r_inner - 0.12, r2=dimple_r_outer - 0.12);
        }
    }
}

module carry_handle() {
    h_thick = 11.6;
    chamf = 2.0;
    difference() {
        hull() {
            for (side = [-1, 1]) {
                translate([side * 52, 30, 0]) cylinder(h = h_thick, r = 8, center=true);
                translate([side * 52, 0, 0]) cylinder(h = h_thick, r = 7, center=true);
            }
        }
        hull() {
            for (side = [-1, 1]) {
                translate([side * 34.5, 14.5, 0]) cylinder(h = h_thick + 6, r = 9.0, center=true);
                translate([side * 42.5, -10, 0]) cylinder(h = h_thick + 6, r = 9.0, center=true);
            }
        }
        for (z_dir = [-1, 1]) {
            hull() {
                for (side = [-1, 1]) {
                    translate([side * 34.5, 14.5, z_dir * (h_thick/2 - chamf/2)])
                        cylinder(h = chamf + 0.2, r1 = z_dir > 0 ? 9.0 : 9.0 + chamf, r2 = z_dir > 0 ? 9.0 + chamf : 9.0, center=true);
                    translate([side * 42.5, -10, z_dir * (h_thick/2 - chamf/2)])
                        cylinder(h = chamf + 0.2, r1 = z_dir > 0 ? 9.0 : 9.0 + chamf, r2 = z_dir > 0 ? 9.0 + chamf : 9.0, center=true);
                }
            }
        }
        for (side = [-1, 1]) {
            translate([side * 44, 0.5, 0]) cube([17.0, 29.0, h_thick + 6], center=true);
            translate([side * 55, 0, 0]) rotate([0, 90, 0]) cylinder(h = 16, r = 1.65, center=true);
            translate([side * 58.5, 0, 0]) rotate([0, 90, 0]) cylinder(h = 4.6, r = 3.2, center=true);
            translate([side * 55.7, 0, 0]) rotate([0, side * 90, 0]) cylinder(h = 1.6, r1 = 1.65, r2 = 3.2, center=true);
        }
        for (fg = [-30, -10, 10, 30]) {
            translate([fg, 14.5, 0]) cylinder(h = h_thick + 6, r = 10.5, center=true);
            for (z_dir = [-1, 1]) {
                translate([fg, 14.5, z_dir * (h_thick/2 - chamf/2)])
                    cylinder(h = chamf + 0.2, r1 = z_dir > 0 ? 10.5 : 10.5 + chamf, r2 = z_dir > 0 ? 10.5 + chamf : 10.5, center=true);
            }
        }
    }
}

// --- 4. CAM-LATCH MODULE ---
module bench_latch(lw = 16.4, p2h = 13.6, tooth_bite = 0.20, spine_r = 1.5, tab_reach = 10.5) {
    tooth_y = -12.65 + tooth_bite;
    difference() {
        union() {
            linear_extrude(height = lw, center = true) {
                union() {
                    // Upper pivot boss & flexible 3.0mm outer spine (clears +1.7mm catch hook tip)
                    hull() { circle(r = 3.4); translate([3.5, -6.0]) circle(r = spine_r); }
                    hull() { translate([3.5, -6.0]) circle(r = spine_r); translate([3.6, -p2h - 1.0]) circle(r = 1.6); }
                    // Mated upward-pointing locking tooth (0.20mm snap-over past 0.45mm barb + ~26-deg release cam ramp)
                    polygon(points = [
                        [2.2, -13.10], [0.8, -13.10], [-0.5, tooth_y],
                        [-2.4, tooth_y], [-2.4, -14.0], [1.8, -15.8], [4.8, -14.4]
                    ]);
                    // Extended ergonomic thumb-pull shelf (16.4mm vertical reach -> clears 35mm Trace)
                    hull() { translate([3.6, -p2h - 1.0]) circle(r = 1.6); translate([tab_reach, -p2h - 1.1]) circle(r = 1.6); }
                }
            }
            // Tapered collar that tucks into the 45-deg top ear (1.9mm height leaves ~1.4mm axial play to smoothly hop parking detent)
            translate([0, 0, lw / 2])
                cylinder(h = 1.9, r1 = 2.6, r2 = 2.0, $fn = 32);
        }
        cylinder(h = lw + 10, r = 1.9, center = true);
        translate([0.9, -10.85, 0]) cube([2.4, 4.0, lw + 2], center = true);
        for (gy = [-6.0, -9.0, -12.0]) {
            translate([3.5 + spine_r + 0.35, gy, 0]) cylinder(h = lw + 2, r = 0.55, center = true);
        }
        // Mated shallow parking detent dimple on Bottom-Ear face (R = 12.45mm from pivot, matches shell 0.45mm dome cleanly)
        translate([3.3, -12.0, -lw / 2])
            scale([1.6, 1.6, park_detent_depth + 0.25])
            sphere(r = 1.0, $fn = 32);
    }
}

// --- 5. MASTER PRODUCTION LAYOUT ---
if (layout_mode == "print_plate") {
    // Column 1: Stacked Tier Shells (Printed on Back Wall for Zero Supports)
    if (tiers > 0) {
        for (t = [0 : tiers - 1]) {
            t_bays = tier_bays[t];
            t_bay_w = (width - (wall * (t_bays + 1))) / t_bays;
            t_drawer_w = t_bay_w - 0.8;

            translate([0, t * (height + 24), depth/2])
                rotate([0, 0, 180])
                rotate([-90, 0, 0])
                color(shell_color) bench_shell(t_bays);

            // Column 2: Individual Drawers for Each Bay in This Tier
            for (b = [0 : t_bays - 1]) {
                d_idx = drawer_starts[t] + b;
                d_rows = drawer_grids[d_idx][0];
                d_cols = drawer_grids[d_idx][1];
                translate([width/2 + 35 + b * (t_drawer_w + 18) + t_drawer_w/2, t * (drawer_d + 24), 0])
                    color(drawer_color) drawer(d_rows, d_cols, t_bays);
            }
        }
    }

    // Top Lid + Optional Carry Handle (Placed below Shells in Column 1)
    if (lid_style > 0) {
        translate([0, -height - 30, depth/2])
            rotate([0, 0, 180])
            rotate([-90, 0, 0])
            color(shell_color) bench_lid();

        if (lid_style == 3) {
            translate([0, -height - 95, 5.8])
                color(latch_color) carry_handle();
        }
    }

    // Column 3: All Required Cam-Latches Laid Flat on Their Side (2 columns when > 10 latches)
    for (l = [0 : ${totalLatches} - 1]) {
        l_col = floor(l / 10);
        l_row = l % 10;
        translate([-width/2 - 45 - l_col * 36, l_row * 32, 16.4 / 2])
            color(latch_color)
            if (l % 2 == 0) {
                bench_latch();
            } else {
                mirror([1, 0, 0]) bench_latch();
            }
    }

    // Column 4: All Custom Slide-In Embossed Labels (2-Color: Shell Base + Drawer Text)
    if (len(labels_list) > 0) {
        for (i = [0 : len(labels_list) - 1]) {
            lw = label_widths[i];
            translate([-width/2 - ${totalLatches > 10 ? 156 : 120}, i * 20, 0]) {
                color(shell_color)
                    translate([0, 0, 0.6])
                    cube([lw, 13.0, 1.2], center=true);
                color(drawer_color)
                    translate([0, 0, 1.2])
                    linear_extrude(height = 0.6)
                    text(labels_list[i], size = 6.5, font = "Liberation Sans:style=Bold", halign = "center", valign = "center");
            }
        }
    }
} else {
    // 3D Stacked Assembly Preview Mode inside OpenSCAD
    if (tiers > 0) {
        for (t = [0 : tiers - 1]) {
            t_bays = tier_bays[t];
            t_bay_w = (width - (wall * (t_bays + 1))) / t_bays;
            translate([0, 0, t * height + height/2]) {
                color(shell_color) bench_shell(t_bays);
                for (b = [0 : t_bays - 1]) {
                    d_idx = drawer_starts[t] + b;
                    bay_cx = -width/2 + wall + (t_bay_w/2) + b * (t_bay_w + wall);
                    translate([bay_cx, 0, -drawer_h/2])
                        color(drawer_color) drawer(drawer_grids[d_idx][0], drawer_grids[d_idx][1], t_bays);
                }
            }
        }
    }
    if (lid_style > 0) {
        translate([0, 0, tiers * height + lid_h/2])
            color(shell_color) bench_lid();
    }
}
`;
}