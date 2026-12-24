// lib/route-reviews.ts
//
// Reseñas REALES de Google por ruta, para el bloque "What travelers say about
// <origen> → <destino>" y para el schema Product de la página.
//
// Fuente: Business Profile Manager de Private Travel Costa Rica, extraído el
// 24-dic-2026 (326 reseñas, todas de 5 estrellas). Textos verbatim; algunos
// recortados a la parte que habla de la ruta, sin cambiar palabras. Las
// fechas relativas de Google se convirtieron al mes aproximado. Copia legible
// en docs/seo/resenas-google-por-ruta.md.
//
// Regla (Diego, 24-dic-2026): acá no se inventa ninguna reseña. Diego pasa el
// texto tal cual está en Google (nombre del autor como aparece, mes y año,
// y el texto completo o el fragmento que habla de esta ruta) y se pega en la
// lista del slug correspondiente. Mientras una ruta tenga la lista vacía, la
// página sigue mostrando las reseñas generales de lib/reviews-data.ts, como
// hasta ahora, y el schema Product sale sin `review` (sólo con el rating
// agregado del negocio).
//
// Cómo agregar una:
//   "sjo-to-la-fortuna": [
//     {
//       author: "Jane D.",            // como aparece en Google
//       location: "Austin, TX",       // opcional, si lo dice la reseña
//       date: "2026-11",              // año-mes de la reseña en Google
//       text: "…texto exacto…",
//       source: "google",
//     },
//   ],

export type RouteReview = {
  author: string;
  location?: string;
  /** "YYYY-MM" como aparece en Google. */
  date: string;
  text: string;
  source: "google" | "tripadvisor";
  /** Siempre 5 salvo que Diego diga otra cosa: sólo publicamos 5 estrellas. */
  rating?: 5;
};

export const ROUTE_REVIEWS: Record<string, RouteReview[]> = {
  // 1. SJO → La Fortuna
  "sjo-to-la-fortuna": [
    {
      author: "Mindy Stern",
      date: "2026-12",
      text:
        "Alejandro was our driver from SJO airport to La Fortuna. He was truly amazing! He navigated road closures due to a festival and got us to our destination. He was polite and an excellent driver. He checked on us many times to see if we needed to stop for snacks, offer us water, or ask if we needed to use the restroom. We are so thankful that he was our driver!",
      source: "google",
    },
    {
      author: "M",
      date: "2026-12",
      text:
        "Alejandro was amazing! What could have been a stressful drive was smooth and easy thanks to him. My boyfriend and I were so impressed by how seamlessly he navigated our four-hour trip to La Fortuna. We stopped for lunch at an amazing restaurant and even had time to pick up a few things at the supermarket. He came prepared with still and sparkling water, Wi-Fi, and music for the long drive. He even pointed out some local spots almost doubling as a tour guide. We’ll definitely book with them again, and we hope to get Alejandro. He’s a true example of kindness and excellent customer service.",
      source: "google",
    },
    {
      author: "Tanja Noel",
      date: "2026-12",
      text:
        "We used Private Travel CR to and from La Fortuna from San Jose. Our drivers, Alejandro and Jeffrey, were very professional, skillful and safe drivers, and very kind guides. The drive was long but they made sure we were comfortable the whole way! Additionally, customs took longer than anticipated, but Alejandro very patiently waited for us and greeted us warmly upon our arrival. Having drivers definitely made our trip much more enjoyable!",
      source: "google",
    },
    {
      author: "A. G",
      date: "2026-12",
      text:
        "We had Jose Pablo as our driver, he was so wonderful. Patient. Amazing. He drove us from the airport to La Fortuna, very safe, friendly, attentive and caring. I would recommend the shuttle company to anyone that wants safe reliable transportation and if you’re lucky you’ll also get Jose Pablo as your driver too. 100 stars. Thank you.",
      source: "google",
    },
    {
      author: "rebecca thomas",
      date: "2026-11",
      text:
        "We had an absolutely wonderful experience with Private Travel Costa Rica! We booked private transportation from San José to La Fortuna, and the service exceeded our expectations. Our driver, Jeff, was amazing! He was incredibly patient, accommodating, and made sure we were comfortable throughout the entire journey. What could have been a long drive turned into one of the most enjoyable parts of our trip! Jeff was kind enough to make several stops along the way so we could grab something to eat, use the restroom, explore different stores, and take in some of Costa Rica’s beautiful sights. We never felt rushed, and his flexibility allowed us to truly enjoy the journey rather than simply travel from one destination to another.",
      source: "google",
    },
    {
      author: "Tim Gill",
      date: "2026-09",
      text:
        "Booked a ride from San Jose to La Fortuna and Pablo Vargas was an amazing driver. He noticed a sloth in a tree and pulled over to let us take pics and even use his binoculars. 6 stars.",
      source: "google",
    },
    {
      author: "Alex A",
      date: "2026-09",
      text:
        "Great trip from San Jose to La Fortuna with Pablo Vargas. He was early, attentive, and a great driver/tour guide stopping along the way to view some local wildlife.",
      source: "google",
    },
    {
      author: "Nora Vargas",
      date: "2026-09",
      text:
        "We had such a great experience… The service was excellent and very punctual from the moment they picked us up at the San José airport and drove us to La Fortuna. We were so happy with the service that we also hired them for a full day. Pablo was our driver and he was amazing… Super friendly, easy to communicate with, and very informative. He made the whole experience comfortable and enjoyable. We would definitely use them again and highly recommend their services to anyone visiting Costa Rica.",
      source: "google",
    },
    {
      author: "Akunna Uka",
      date: "2025-03",
      text:
        "Pablo was excellent. He was waiting when we entered the lobby and had spoken with the concierge so we were informed of his arrival as we checked out. The shuttle was pristinely clean and had nice amenities including outlets, WiFi, and seats that adjusted. Booking a private shuttle was great because we were able to stop off to purchase food and drink on our schedule. For a group, depending on the size, it may even be more economical than booking tickets on a shared shuttle. Pablo was excellent about pointing things out during our 3.5hour drive and answering our questions about La Fortuna and the country as a whole.",
      source: "google",
    },
    {
      author: "Meg Griesmer",
      date: "2026-01",
      text:
        "Highly recommend using this service. We used it for 3 trips, a total of 11 hours. The drivers arrived early/on time, the van was nice and clean, and the drivers were friendly. The drive from SJO to La Fortuna is winding, and we were so grateful that we didn't have to drive it. Also, we all slept for much of the travel. The drivers know shortcuts, so our trips were quicker. The smartest thing we did in CR was to hire private transportation.",
      source: "google",
    },
    {
      author: "Cesar Zorrilla",
      date: "2025-09",
      text:
        "10/10 - SJO Airport to La Fortuna safely and got to see a bunch of awesome sights on the way over. Our driver Diego was the best of the best. Highly recommend.",
      source: "google",
    },
    {
      author: "Nancy Lobb",
      date: "2025-01",
      text:
        "Diego was a great person to book or trip from SJO to La Fortuna with. Diego arrived on time with a brand new van that took all 4 of us and all of our luggage. Diego speaks and understands English very well and explained a lot about Costa Rica and sights we saw on our trip from SJO to La Fortuna. Even stopped for us to see a waterfall and have lunch at a soda. Would definitely recommend him or anyone from his company, would not hesitate to use his services again.",
      source: "google",
    },
    {
      author: "Mukund Vijay",
      date: "2023-12",
      text:
        "We recently had the pleasure of having Diego as our driver for our family trip from San Jose Airport to La Fortuna in Costa Rica. From the onset, Diego was more than just a driver; he was a wonderful guide, offering us invaluable recommendations on various tours, including the unforgettable volcano hike and the fascinating sloth tour. What truly set Diego apart was his incredible way with children. He kept our kids engaged and excited throughout the journey, turning what could have been a tiring drive into a fun and memorable experience.",
      source: "google",
    },
  ],
  // 2. Manuel Antonio → SJO
  "manuel-antonio-quepos-to-sjo-juan-santamaria-int-airport": [
    {
      author: "Dora Louie",
      date: "2026-07",
      text:
        "Totally reliable company and wonderful service. We had a long 3 hour drive from Manuel Antonio to San Jose Santa Maria International Airport and booked with Private Travel Costa Rica. Since our flight home was early in the morning, we needed to leave Manuel Antonio at 3am!! I was nervous about the driver not showing up and our party of five missing our flight back to SFO. I texted the day before and he promptly responded to my text messages confirming my reservation with them. He arrived right at the stated time of 3am and was very courteous and friendly. The car was immaculately clean and air conditioned to just the right temperature. He helped with all the luggage handling and was so professional. We would definitely rebook with this company again on our next trip to Costa Rica.",
      source: "google",
    },
    {
      author: "Megan Mullins",
      date: "2024-04",
      text:
        "Diego was absolutely FANTASTIC! We needed a way to get to Quepos from La Fortuna, and we stumbled upon the transfer service last minute. Not only was he very friendly, but he drove safe. These roads can be rough to drive through, and ride through, and I felt safe the entire time. His vehicle was very spacious and comfortable. It was such a wonderful experience that we immediately booked a return transfer to the airport from Quepos. It’s the safest I’ve felt this entire trip, and I can’t recommend his service enough!",
      source: "google",
    },
    {
      author: "Temp O'rary",
      date: "2026-12",
      text:
        "For our transfer to the airport a few days later, we kept with the standard and it was way different [from the VIP]. A competent and on time driver. If you want a basic transfer, don't elect for VIP and you will still be satisfied with the reliableness and strength of Diego's communication in terms of planning and confirmation.",
      source: "google",
    },
    {
      author: "Krystal B",
      date: "2024-06",
      text:
        "Safe, reliable, and comfortable transportation was one of the most important things to me when planning this trip. Luis Diego Salas Oviedo and his company Private Travel Costa Rica provided our 5 hour car ride from La Fortuna to Manuel Antonio. From the moment he picked us up, we felt completely safe with him. Also, his van is very new (it can accommodate up to 6 people), and wifi is provided as an added bonus. We look forward to using him again in a few days when we return to the airport from Manuel Antonio!",
      source: "google",
    },
    {
      author: "Stephanie Bagwell",
      date: "2025-12",
      text:
        "Both my partner and I were hesitant about renting a car and navigating the roads of Costa Rica on our own, especially with the long routes to travel between San Jose, Manuel Antonio, and La Fortuna. Thankfully we found Diego and Carlos, whom I'm convinced are the best drivers in the country! They were prompt, reliable, polite, spoke incredible English, had very comfortable, large and clean cars, and even provided wi-fi in the car for us to use! Both Diego and Carlos knew the best spots to stop for a snack, drink, souvenir, or photo op to break up the drive.",
      source: "google",
    },
    {
      author: "stephanie chang",
      date: "2025-12",
      text:
        "We used this service for all 3 of our rides from SJO > La Fortuna, La Fortuna > Jaco, Jaco > SJO. We had three different drivers and they were all great and friendly! Communication was seamless and Diego is very responsive. Prices are very fair. Despite the long and difficult drives with windy roads, the drivers ensured we were comfortable and were prepared for anything. They provided water bottles and even WiFi!",
      source: "google",
    },
  ],
  // 3. LIR → La Fortuna
  "lir-to-la-fortuna": [
    {
      author: "Meghan Gaska",
      date: "2026-11",
      text:
        "Highly recommend! Our driver, Alejandro, made us feel safe and comfortable on the long airport transfer (Liberia to La Fortuna) and secondly from La Fortuna to Tamarindo. He was on time and friendly.",
      source: "google",
    },
    {
      author: "Allison Flesch",
      date: "2026-07",
      text:
        "Julio was amazing!!! He picked us up from Liberia Airport and drove my husband and I to our resort in La Fortuna. He stopped along the way to let us try some of his favorite local cuisine -which was incredible- and also spotted sloths and howler monkeys, which he stopped for us to get some amazing pictures. So informative and just a really wonderful guy to help us kick our trip off in a wonderful way.",
      source: "google",
    },
    {
      author: "Rayna Marshall",
      date: "2025-04",
      text:
        "We booked a private shuttle from Liberia Airport to La Fortuna. Communication was excellent from the time of booking up until directions for pick up. Our driver was on time stopped for lunch and even pointed out different species of birds.",
      source: "google",
    },
    {
      author: "Andrea Reid",
      date: "2024-03",
      text:
        "We had a group of 8, 4 adults and 4 kids (ages 4-8) and had a great experience with Private Travel CR. Diego and his drivers had excellent communication through WhatsApp and the rides were safe and smooth. We had a van from Liberia airport to La Fortuna, La Fortuna to Tamarindo, and then back to Liberia airport. This was one of the best prices I found and the vans were in great shape.",
      source: "google",
    },
    {
      author: "Rosie Mirick",
      date: "2024-04",
      text:
        "We used them 3 different times, from Liberia to La Fortuna, La Fortuna to Playa Flamingo and from Playa Flamingo back to Liberia. It was absolutely perfect every time! Each driver was on time and absolutely amazing. We told them different places we needed to stop and they each chose perfect stops on our routes. My husband and I loved being able to follow locals who knew where they were going and who knew the best places to stop (like Macadamia Cafe. Perfect lunch/dinner stop on the way to La Fortuna).",
      source: "google",
    },
    {
      author: "Karen Gloer",
      date: "2024-03",
      text:
        "They were wonderful to work with. So flexible, reliable and easy to communicate with. Their van was so comfy for our 3 hours drive from Guanacaste to La Fortuna. Also, their rates were great!",
      source: "google",
    },
    {
      author: "Laura Wolfe",
      date: "2024-02",
      text:
        "We can’t recommend Diego enough - he made our trip to Costa Rica so relaxing! He picked us up at Liberia and drove us to La Fortuna. We were relieved to not be driving at night. Diego also arranged tours for us.",
      source: "google",
    },
    {
      author: "Srikanth Raghunathan",
      date: "2026-01",
      text:
        "Diego Salas and his team made our trip to Costa Rica seamless and truly a pleasurable experience. We used his transport service through our entire stay and travelled from LIR - La Fortuna - Tamarindo - LIR. All of his staff (Jeffery, Orlando, Gabriel) were very punctual, professional and above all courteous and super nice through our trips.",
      source: "google",
    },
    {
      author: "Tiffany Rice",
      date: "2026-11",
      text:
        "Our driver, Alejandro, did an excellent job transporting us from San Jose to La Fortuna and then to Liberia. The roads and traffic would have been very difficult to manage ourselves and we were so thankful for his superior driving skills. The whole experience was easy and professional, taking the guess work out of navigating an unfamiliar country.",
      source: "google",
    },
    {
      author: "Lamandra Kuck",
      date: "2024-03",
      text:
        "Luis drove my family from Nosara to La Fortuna one day and then from La Fortuna to Liberia airport at the end of our vacation. He was friendly and personable and his van is very clean, air conditioned and has wifi! His rate was better than the three other drivers from whom I requested quotes as well.",
      source: "google",
    },
  ],
  // 4. La Fortuna → Manuel Antonio
  "la-fortuna-to-manuel-antonio": [
    {
      author: "Temp O'rary",
      date: "2026-12",
      text:
        "The first was a long 7 hour transfer (drive itself does not take that long, we had stops) with Miguel from La Fortuna to Manuel Antonio. And this was incredible. What could have been a basic transfer instead turned into essentially our favorite tour of the trip. We saw sloths, more scarlet macaws than anywhere else. He went out of his way to stop and show us animals, with plenty of facts and genuine excitement about seeing them. He planned 3 stops for us, including a brief visit to a butterfly garden (free) we would have never found on our own, the classic crocodile bridge stop, and his favorite local soda with excellent arroz con pollo. Perfectly spaced to stretch our legs and use the bathroom. I have never had a better transfer and I doubt I ever will. Now, we did pay for the VIP upgrade, which you can book when you book directly through his website. It was an extra 80$ and well worth it for the quality of transfer we received.",
      source: "google",
    },
    {
      author: "Ishaan Kaul",
      date: "2026-08",
      text:
        "Pablo Vargas was an excellent driver and guide. He took us from La Fortuna to Manuel Antonio and for 5 hours it was like sitting with a friend. Very warm, knowledgeable, kind and funny, he took us very safely and comfortably. 5/5 Pura Vida service",
      source: "google",
    },
    {
      author: "Sophie Taylor",
      date: "2026-02",
      text:
        "A special mention to Oscar on our La Fortuna to Manuel Antonio leg of the trip; he was warm and thoughtful, we enjoyed lunch together and he showed us crocodile bridge. He was brilliant with our children and felt like we made a friend. We would definitely use Diego and his company again and highly recommend for transport and tours in Costa Rica.",
      source: "google",
    },
    {
      author: "jessica jones",
      date: "2026-02",
      text:
        "Jon drove us on a 6-hour journey from La Fortuna down to Manuel Antonio where we stayed the remainder of our vacation, and it honestly felt less like a shuttle ride and more like traveling with a close friend who knows everything there is to know about Costa Rica. The luxury vehicle was beyond comfortable—spacious, smooth, and immaculate—and Jon made the time fly by. He even stopped so we could have lunch at his favorite restaurant in Quepos, where we had the best seafood of our entire trip.",
      source: "google",
    },
    {
      author: "Krystal B",
      date: "2024-06",
      text:
        "Luis Diego Salas Oviedo and his company Private Travel Costa Rica provided our 5 hour car ride from La Fortuna to Manuel Antonio. From the moment he picked us up, we felt completely safe with him. Luis is an excellent driver, very friendly, and was extremely accommodating and patient when both of my teenage daughters got sick during the ride. Also, his van is very new (it can accommodate up to 6 people), and wifi is provided as an added bonus.",
      source: "google",
    },
    {
      author: "Kirsi Rinne",
      date: "2024-01",
      text:
        "Enjoyable and safe ride with Diego. Highly recommended, chatting with him made the 5 hour trip from Fortuna to Manuel Antonio feel much less. Excellent communication beforehand.",
      source: "google",
    },
    {
      author: "Hudson",
      date: "2023-12",
      text:
        "We had a 5 hour ride from La Fortuna to Manuel Antonio with Diego our driver. He gave us lots of information about Costa Rica, and it was a great trip!",
      source: "google",
    },
    {
      author: "Megan Mullins",
      date: "2024-04",
      text:
        "We needed a way to get to Quepos from La Fortuna, and we stumbled upon the transfer service last minute. The trip was 5 hours, but it literally flew by. He made sure to point out different things along the way, allowed for as many stops as we wanted/needed, and even stopped to show us some animals and fruit!! I even got to try my first Soursop smoothie. 10/10 recommend.",
      source: "google",
    },
    {
      author: "Sara Colón",
      date: "2026-03",
      text:
        "We had a great ride with Pablo. He made our long trip from Manuel Antonio to La Fortuna enjoyable. He was very accommodating to our family with two small children (3 and 6). We would definitely recommend using this company and riding with Pablo.",
      source: "google",
    },
    {
      author: "Kevin Connolly",
      date: "2026-11",
      text:
        "Our drivers were excellent, especially Jeffery, who took us from Quepos to Arenal. The drive took us through the mountains and a number of towns, and past some incredible scenery. Jeffery navigated the route in a very safe and efficient manner, and made our entire family feel very comfortable and like we were a member of his. The company uses clean, comfortable vans. You can arrange for snacks and drinks to be provided and you can add stops along the way.",
      source: "google",
    },
  ],
  // 5. SJO → Manuel Antonio
  "sjo-to-manuel-antonio": [
    {
      author: "Mike Schechter",
      date: "2026-12",
      text:
        "We love these guys! On time, super comfortable service, reasonably priced. Our drivers, Alejandro from MA to La Fortuna, Carlos from SJ to MA, and Pablo bringing my in-laws from SJ to MA, were all wonderful guides and gracious hosts. The rest stops they picked on our long drives were perfect for our little kids and our in-laws. Absolutely stellar service and great ambassadors for Costa Rica and pura vida!",
      source: "google",
    },
    {
      author: "Francesca Pinto",
      date: "2026-10",
      text:
        "Pablo Vargas is, first and foremost, a fantastic driver. We felt so safe during our 4 hour drive from San Jose to Quepos. Pablo was incredibly friendly and helpful. He pulled over so we could watch the sunset and even helped us grocery shop on our way to our Airbnb. I cannot recommend him highly enough.",
      source: "google",
    },
    {
      author: "Michelle",
      date: "2026-12",
      text:
        "We had a fantastic ride with Gafry! He was professional and kind from the moment he picked us up. We unfortunately got stuck in major delays, so our day was much longer than expected. But he made sure we were comfortable and even took us to a special stop so my kids could see crocodiles. Thank you!",
      source: "google",
    },
    {
      author: "Shannon Moore",
      date: "2026-12",
      text:
        "Carlos was fabulous. He drove us the four and a half hours from San José airport to our property in Uvita, and the whole trip could not have been easier. He was polite, professional, and genuinely accommodating — he stopped midway so we could get refreshments and stretch our legs, and never made us feel rushed. Our property was genuinely difficult to find, up a steep driveway in the dark. Carlos hung in there, worked it out, and got us right to the door.",
      source: "google",
    },
    {
      author: "Stephanie Bagwell",
      date: "2025-12",
      text:
        "Both my partner and I were hesitant about renting a car and navigating the roads of Costa Rica on our own, especially with the long routes to travel between San Jose, Manuel Antonio, and La Fortuna. Thankfully we found Diego and Carlos, whom I'm convinced are the best drivers in the country! They were prompt, reliable, polite, spoke incredible English, had very comfortable, large and clean cars, and even provided wi-fi in the car for us to use!",
      source: "google",
    },
    {
      author: "Dan Paulo Dee",
      date: "2024-05",
      text:
        "From the moment we arrived at SJO, Diego and his team took exceptional care of us. They transported us seamlessly to La Fortuna, Manuel Antonio, Puerto Jimenez, and back to SJO. Their level of professionalism was unmatched, and they were always on time, making our travel between destinations completely stress-free. The cost of hiring them for two weeks was comparable to renting a car, but without the stress of driving, navigating, parking fees, and worrying about potential break-ins.",
      source: "google",
    },
  ],
  // 6. La Fortuna → SJO
  "la-fortuna-to-sjo": [
    {
      author: "Brooke Bertan",
      date: "2026-11",
      text:
        "Jeffrey was a great driver! He arrived early and was wonderful throughout. His driving was very smooth and I felt safe all the way from La Fortuna to SJO airport! Would recommend!",
      source: "google",
    },
    {
      author: "R&K Natividad",
      date: "2026-06",
      text:
        "We had a really nice ride with Pablo from La Fortuna to San Jose. We saw Scarlet Macaws while driving and he stopped so we could take photos! He was very friendly and drove safe. He also answered a lot of questions we had about Costa Rica. I would recommend this service.",
      source: "google",
    },
    {
      author: "Kelly",
      date: "2025-06",
      text:
        "Carlos drove us from San Jose to Monteverde and Diego drove us from La Fortuna to San Jose. They were both delightful and kind. We had great conversations and Diego even made a special stop to show us a sloth! He pulled out his scope so we could see it up close and take amazing photos.",
      source: "google",
    },
    {
      author: "Spandan Daftary",
      date: "2024-02",
      text:
        "Had a great experience with Diego, he picked us up in La Fortuna and drove us to San Jose for our flight. He was extremely kind and was on time. He had a nice new van that was very comfortable for our family. I requested two booster seats and he brought those for no additional charge. Highly recommend booking him.",
      source: "google",
    },
    {
      author: "Katherine Sutherland",
      date: "2024-04",
      text:
        "We booked this company for transport from La Fortuna to Alajuela - SJO airport. The driver was great! Nice van, very clean, it was comfortable. Made the 3 hr ride enjoyable :)",
      source: "google",
    },
    {
      author: "Greg",
      date: "2024-01",
      text:
        "I called for a last minute shuttle from La Fortuna to San Jose for an early morning flight. They were extremely accommodating and made sure I made my flight! I will definitely use them again! Very nice van and very clean and professional!",
      source: "google",
    },
    {
      author: "Angela",
      date: "2023-11",
      text:
        "He took us from San Jose to La Fortuna and vice versa, which meant we spent a total of 6+ hours with him. During the journey, he includes a break or two at clean rest stops and even showed us a waterfall on our way back! Costa Rica is known to have windy roads, and Diego, knowing that a few of us normally get motion sickness, took extra precaution in making sure we were comfortable by driving carefully and smoothly.",
      source: "google",
    },
    {
      author: "Allison Ly",
      date: "2023-11",
      text:
        "On our trip back to San Jose, he took a different route so that we were able to see more of Costa Rica - La Paz waterfall which was gorgeous and we were also able to see more of the luscious vegetation of Costa Rica as well.",
      source: "google",
    },
    {
      author: "Azia Malloy",
      date: "2024-09",
      text:
        "Very enjoyable ride, we felt safe and relaxed the whole time. Our trip back to SJO from La Fortuna with Eddie was just as lovely. I would highly recommend.",
      source: "google",
    },
    {
      author: "Nahara Rivera",
      date: "2025-07",
      text:
        "Ronald and José were excellent drivers, very kind and very funny, while going on our way to La Fortuna and going back to San José they would stop and show some animals and waterfalls, Diego would respond very fast to my emails and he was so nice too, I recommend them 100%, they made my trip way better!",
      source: "google",
    },
  ],
  // 7. La Fortuna → Tamarindo
  "la-fortuna-to-tamarindo": [
    {
      author: "a s",
      date: "2026-08",
      text:
        "We had a very good transport from La Fortuna to Tamarindo. Our driver had good suggestions for stops and was very efficient and friendly.",
      source: "google",
    },
    {
      author: "Meghan Gaska",
      date: "2026-11",
      text:
        "Highly recommend! Our driver, Alejandro, made us feel safe and comfortable on the long airport transfer (Liberia to La Fortuna) and secondly from La Fortuna to Tamarindo. He was on time and friendly.",
      source: "google",
    },
    {
      author: "Andrea Reid",
      date: "2024-03",
      text:
        "We had a group of 8, 4 adults and 4 kids (ages 4-8) and had a great experience with Private Travel CR. We had a van from Liberia airport to La Fortuna, La Fortuna to Tamarindo, and then back to Liberia airport. This was one of the best prices I found and the vans were in great shape. It was nice to have this transportation arranged in advance.",
      source: "google",
    },
    {
      author: "Alisha Henderson",
      date: "2024-03",
      text:
        "We recently utilized Private Travel Costa Rica and they were phenomenal. Diego helped me with transportation from the airport, to Fortuna, to Tamarindo, and back to the airport. His staff was on time, kind, and courteous. The vehicles were clean and stocked with water. Additionally, the communication was superior.",
      source: "google",
    },
    {
      author: "shannon whitney anson",
      date: "2025-04",
      text:
        "This was our first time traveling to Costa Rica (we flew into San Jose and spent half of our time in La Fortuna and the other half in Tamarindo). Diego answered me right away and gave me great advice for what time to leave and even gave wonderful options for sites to stop and see on our way on each ride. His vans are immaculate, the drivers were so nice and knowledgeable and we felt so stress free on the entire trip.",
      source: "google",
    },
    {
      author: "Srikanth Raghunathan",
      date: "2026-01",
      text:
        "We used his transport service through our entire stay and travelled from LIR - La Fortuna - Tamarindo - LIR. All of his staff were very punctual, professional and above all courteous and super nice through our trips.",
      source: "google",
    },
    {
      author: "Brian Bastiansen",
      date: "2025-01",
      text:
        "We have been using the company for our transfers from Uvita to Tamarindo to Arenal and to San José. Only nice and reliable drivers paying attention to our needs, fine and clean cars with water and WiFi. The communication with Diego is superb and reliable and we have experienced him contacting us the day before every transfer, which made us very comfortable.",
      source: "google",
    },
  ],
  // 8. La Fortuna → Conchal (pocas reseñas específicas de esta ruta)
  "la-fortuna-to-conchal": [
    {
      author: "Rosie Mirick",
      date: "2024-04",
      text:
        "We used them 3 different times, from Liberia to La Fortuna, La Fortuna to Playa Flamingo and from Playa Flamingo back to Liberia. It was absolutely perfect every time! Each driver was on time and absolutely amazing. We told them different places we needed to stop and they each chose perfect stops on our routes.",
      source: "google",
    },
    {
      author: "xjasonsx",
      date: "2026-11",
      text:
        "Pablo drove us from Playa Flamingo to La Fortuna, and it was a great trip. He made several requested stops along the way, recommended delicious local food, and gave us inside tips on places we never would have found on our own. Friendly, helpful, and made the long drive fun.",
      source: "google",
    },
    {
      author: "Raf LpA",
      date: "2026-05",
      text:
        "Excellent service, very attentive, punctual, and a fair price. Transfers from Alajuela Airport to hotels, Poás Volcano, Fortuna, and Conchal Beach. 100% recommended. (Traducida por Google del español)",
      source: "google",
    },
  ],
  // 9. La Fortuna → Papagayo (pocas reseñas específicas; reseñas de Guanacaste)
  "la-fortuna-to-papagayo": [
    {
      author: "Esther Lee",
      date: "2026-01",
      text:
        "Such hospitable and kind service!! Pablo was our driver and was very friendly and conversational. On the way back to the airport we stopped by a great spot called Cafe Macadamia and he showed us a great lookout point of Lake Arenal. The company is very communicative and responsive - would highly recommend.",
      source: "google",
    },
    {
      author: "Nati",
      date: "2026-12",
      text:
        "Excellent service! I needed to transport my parents from San Jose to Guanacaste - Playa Hermosa, and the driver, Marlon, who made both trips, was a wonderful person. His kindness and professionalism were exceptional. He offered Wi-Fi in the car so we could stay connected, made a stop to rest in a beautiful place surrounded by nature, and the van was comfortable and impeccably clean. They were punctual and very respectful. (Traducida por Google del español)",
      source: "google",
    },
    {
      author: "Karen Gloer",
      date: "2024-03",
      text:
        "They were wonderful to work with. So flexible, reliable and easy to communicate with. Their van was so comfy for our 3 hours drive from Guanacaste to La Fortuna. Also, their rates were great!",
      source: "google",
    },
    {
      author: "Malik Wells",
      date: "2026-11",
      text:
        "We had an excellent experience with our driver Alejandro! He drove us from the JW Marriott Costa Elena to the Gran Hotel in downtown San José and made the entire journey comfortable and enjoyable. Along the way, he went above and beyond by offering us beverages and even making a stop so we could grab something to eat.",
      source: "google",
    },
    {
      author: "Vinh Le",
      date: "2024-04",
      text:
        "Our group of 10 was so well taken care by Diego Salas & his company from day 1 to day 7 during our stay here in CR. Transportation, transfers, tours, private van services... were all A+ LIR - Guanacaste - La Fortuna/Arenal - LIR. The drivers were all courteous & genuinely friendly.",
      source: "google",
    },
  ],
};

export function getRouteOwnReviews(slug: string | null | undefined): RouteReview[] {
  if (!slug) return [];
  return ROUTE_REVIEWS[slug] ?? [];
}

/** "2026-11" → "Nov 2026" para la tarjeta. */
export function formatReviewDate(ym: string): string {
  const m = /^(\d{4})-(\d{2})$/.exec(ym);
  if (!m) return ym;
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const idx = Number(m[2]) - 1;
  return months[idx] ? `${months[idx]} ${m[1]}` : ym;
}
