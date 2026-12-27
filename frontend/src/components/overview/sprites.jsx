// const STATUS_COLORS = { nominal: "#00f3ff", warning: "#ffaa00", fault: "#ff5574", pending: "#a4b7c9", unknown: "#a4b7c9" };

// function drawCore(canvas, reducedMotion, phaseRef) {
//   const context = canvas.getContext("2d");
//   if (!context) return () => {};
//   const particles = Array.from({ length: 180 }, (_, index) => ({
//     angle: (index * 2.39996) % (Math.PI * 2),
//     radius: 0.2 + ((index * 37) % 100) / 150,
//     speed: 0.00012 + (index % 7) * 0.000025,
//     size: 0.7 + (index % 4) * 0.35,
//   }));
//   let frameId;
//   const render = (time) => {
//     const rect = canvas.getBoundingClientRect();
//     const dpr = Math.min(window.devicePixelRatio || 1, 2);
//     const width = Math.max(1, Math.round(rect.width * dpr));
//     const height = Math.max(1, Math.round(rect.height * dpr));
//     if (canvas.width !== width || canvas.height !== height) {
//       canvas.width = width;
//       canvas.height = height;
//     }
//     const scale = Math.min(width, height);
//     context.clearRect(0, 0, width, height);
//     context.save();
//     context.translate(width / 2, height / 2);
//     const pulse = 1 + Math.sin(time * 0.0018) * 0.035;
//     const glow = context.createRadialGradient(0, 0, scale * 0.03, 0, 0, scale * 0.34);
//     glow.addColorStop(0, "rgba(163,245,255,.34)");
//     glow.addColorStop(0.32, "rgba(0,243,255,.16)");
//     glow.addColorStop(1, "rgba(0,80,145,0)");
//     context.fillStyle = glow;
//     context.beginPath();
//     context.arc(0, 0, scale * 0.36 * pulse, 0, Math.PI * 2);
//     context.fill();
//     for (const particle of particles) {
//       const angle = particle.angle + (reducedMotion ? 0 : time * particle.speed);
//       const radius = scale * particle.radius * 0.3;
//       const x = Math.cos(angle) * radius;
//       const y = Math.sin(angle) * radius * 0.55;
//       context.fillStyle = `rgba(130,230,255,${0.16 + particle.radius * 0.55})`;
//       context.beginPath();
//       context.arc(x, y, particle.size * dpr, 0, Math.PI * 2);
//       context.fill();
//     }
//     context.restore();
//     phaseRef.current = time;
//     frameId = requestAnimationFrame(render);
//   };
//   frameId = requestAnimationFrame(render);
//   return () => cancelAnimationFrame(frameId);
// }

// function projectOrb(canvas, projects, selectedProjectId, reducedMotion, phaseRef, toggleProjectPanel) {
//   const context = canvas.getContext("2d");
//   if (!context) return () => {};

//   const orbs = projects.map((project, index) => ({
//     id: project.project_id,
//     angle: (index * 2.39996) % (Math.PI * 2), // Spread orbs evenly around the core
//     radius: 0.5 + index * 0.1, // Distance from the core
//     size: 10, // Base size of the orb
//     status: getProjectOrbStatus(project.summary?.status), // Status of the project
//   }));

//   let frameId;

//   const render = (time) => {
//     const rect = canvas.getBoundingClientRect();
//     const dpr = Math.min(window.devicePixelRatio || 1, 2);
//     const width = Math.max(1, Math.round(rect.width * dpr));
//     const height = Math.max(1, Math.round(rect.height * dpr));

//     if (canvas.width !== width || canvas.height !== height) {
//       canvas.width = width;
//       canvas.height = height;
//     }

//     context.clearRect(0, 0, width, height);
//     context.save();
//     context.translate(width / 2, height / 2); // Center the drawing at the core

//     const scale = Math.min(width, height) * 0.4; // Scale for the orbit radius
//     const pulse = 1 + Math.sin(time * 0.0018) * 0.035; // Pulsing effect for selected orb

//     orbs.forEach((orb) => {
//       const isSelected = String(orb.id) === String(selectedProjectId);
//       const angle = orb.angle + (reducedMotion ? 0 : time * 0.0005); // Animate orbit
//       const distance = scale * orb.radius;
//       const x = Math.cos(angle) * distance;
//       const y = Math.sin(angle) * distance;

//       // Draw the orb
//       context.beginPath();
//       context.arc(
//         x,
//         y,
//         isSelected ? orb.size * 1.5 * pulse : orb.size, // Expand size if selected
//         0,
//         Math.PI * 2
//       );
//       context.fillStyle = STATUS_COLORS[orb.status] || STATUS_COLORS.unknown;
//       context.fill();

//       // Draw a glow effect for the selected orb
//       if (isSelected) {
//         const glow = context.createRadialGradient(x, y, 0, x, y, orb.size * 3);
//         glow.addColorStop(0, "rgba(255,255,255,0.6)");
//         glow.addColorStop(1, "rgba(255,255,255,0)");
//         context.fillStyle = glow;
//         context.beginPath();
//         context.arc(x, y, orb.size * 3, 0, Math.PI * 2);
//         context.fill();
//       }

//       // Draw the project name near the orb
//       context.fillStyle = "#ffffff";
//       context.font = "12px sans-serif";
//       context.textAlign = "center";
//       context.fillText(projects.find((p) => p.project_id === orb.id)?.project_name || "Unknown", x, y - orb.size - 10);

//       // Add click event listener for the orb
//       canvas.addEventListener("click", (event) => {
//         const rect = canvas.getBoundingClientRect();
//         const clickX = (event.clientX - rect.left) * dpr;
//         const clickY = (event.clientY - rect.top) * dpr;

//         // Use a larger hitbox for click detection
//         const hitboxRadius = orb.size * 1.5; // Increase the hitbox size
//         if (Math.hypot(clickX - (width / 2 + x), clickY - (height / 2 + y)) <= hitboxRadius * dpr) {
//           toggleProjectPanel(orb.id);
//         }
//       });
//     });

//     context.restore();
//     phaseRef.current = time;
//     frameId = requestAnimationFrame(render);
//   };

//   frameId = requestAnimationFrame(render);
//   return () => cancelAnimationFrame(frameId);
// }
