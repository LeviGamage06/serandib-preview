/* Source-linked directory. Venue checks retain their individual dates. */
(function(root){
 const data={
  "checkedAt": "2026-12-13",
  "venues": [
    {
      "id": "kingsbury",
      "name": "The Kingsbury Colombo",
      "city": "Colombo",
      "source": "https://www.thekingsburyhotel.com/weddings/wedding-packages-and-menus",
      "description": "Ballrooms and an ocean-facing lawn in Colombo 01.",
      "checkedAt": "2026-12-13",
      "packages": [],
      "maxGuests": null,
      "quoteReason": "Request a dated quote from the hotel. No verified package price is on file for this period."
    },
    {
      "id": "radisson",
      "name": "Radisson Blu Hotel, Galadari Colombo",
      "city": "Colombo",
      "source": "https://www.radissonhotels.com/en-us/hotels/radisson-blu-galadari-colombo/weddings",
      "description": "The Blu Grand Ballroom, with a column-free layout.",
      "checkedAt": "2026-12-13",
      "packages": [
        {
          "id": "radisson-amethyst",
          "name": "Amethyst",
          "kind": "perPerson",
          "rate": 9800,
          "servicePercent": 10,
          "validUntil": "2027-12-30",
          "includes": [
            "Welcome drinks; stage and dance floor",
            "Sea-view room upgrade with breakfast, subject to terms"
          ],
          "conditions": [
            "Minimum attendance, event capacity and room-benefit conditions need confirmation.",
            "The hotel gives an end date only. Coverage begins on our verification date."
          ],
          "taxNote": "10% service included in subtotal; government taxes are additional and not yet calculated.",
          "validFrom": "2026-12-13"
        },
        {
          "id": "radisson-emerald",
          "name": "Emerald",
          "kind": "perPerson",
          "rate": 11800,
          "servicePercent": 10,
          "validUntil": "2027-12-30",
          "includes": [
            "Welcome drinks; stage and dance floor",
            "Valet parking for up to 50 vehicles; selected dining benefits"
          ],
          "conditions": [
            "Minimum attendance, event capacity and room-benefit conditions need confirmation.",
            "The hotel gives an end date only. Coverage begins on our verification date."
          ],
          "taxNote": "10% service included in subtotal; government taxes are additional and not yet calculated.",
          "validFrom": "2026-12-13"
        },
        {
          "id": "radisson-diamond",
          "name": "Diamond",
          "kind": "perPerson",
          "rate": 14300,
          "servicePercent": 10,
          "validUntil": "2027-12-30",
          "includes": [
            "Welcome drinks; stage and dance floor",
            "Sea-view suite upgrade; valet parking for up to 75 vehicles"
          ],
          "conditions": [
            "Minimum attendance, event capacity and room-benefit conditions need confirmation.",
            "The hotel gives an end date only. Coverage begins on our verification date."
          ],
          "taxNote": "10% service included in subtotal; government taxes are additional and not yet calculated.",
          "validFrom": "2026-12-13"
        }
      ],
      "maxGuests": null,
      "quoteReason": null
    },
    {
      "id": "galle-face",
      "name": "Galle Face Hotel",
      "city": "Colombo",
      "description": "The Jubilee and Grand ballrooms on the Colombo seafront.",
      "source": "https://gallefacehotel.com/weddings/wedding-packages/",
      "checkedAt": "2026-12-13",
      "packages": [
        {
          "id": "gfh-2027-14900",
          "name": "Heritage Celebration",
          "rate": 14900,
          "priceYear": 2027,
          "kind": "perPerson",
          "source": "https://gallefacehotel.com/wp-content/uploads/2026/08/Wedding-Package.pdf",
          "includes": [
            "Wedding dressing room",
            "Suite stay with breakfast, subject to package terms"
          ],
          "conditions": [
            "Selected benefits require 150 guests in the Jubilee Ballroom or 250 in the Grand Ballroom. Check the minimum for your event."
          ],
          "taxNote": "Net price per guest. Confirm optional extras, room charges and any changes with the hotel."
        },
        {
          "id": "gfh-2027-16900",
          "name": "Imperial Journey",
          "rate": 16900,
          "priceYear": 2027,
          "kind": "perPerson",
          "source": "https://gallefacehotel.com/wp-content/uploads/2026/08/Wedding-Package.pdf",
          "includes": [
            "Wedding dressing room",
            "Suite stay with breakfast, subject to package terms"
          ],
          "conditions": [
            "Selected benefits require 150 guests in the Jubilee Ballroom or 250 in the Grand Ballroom. Check the minimum for your event."
          ],
          "taxNote": "Net price per guest. Confirm optional extras, room charges and any changes with the hotel."
        },
        {
          "id": "gfh-2027-20900",
          "name": "Empress Experience",
          "rate": 20900,
          "priceYear": 2027,
          "kind": "perPerson",
          "source": "https://gallefacehotel.com/wp-content/uploads/2026/08/Wedding-Package.pdf",
          "includes": [
            "Wedding dressing room",
            "Suite stay with breakfast, subject to package terms"
          ],
          "conditions": [
            "Selected benefits require 150 guests in the Jubilee Ballroom or 250 in the Grand Ballroom. Check the minimum for your event."
          ],
          "taxNote": "Net price per guest. Confirm optional extras, room charges and any changes with the hotel."
        }
      ]
    },
    {
      "id": "hilton",
      "name": "Hilton Colombo",
      "city": "Colombo",
      "source": "https://www.hilton.com/en-gb/hotels/colhitw-hilton-colombo/events/",
      "description": "Ballroom and other event spaces in central Colombo.",
      "checkedAt": "2026-10-02",
      "packages": [],
      "maxGuests": null,
      "quoteReason": "Request a dated quote from the hotel. No verified package price is on file for this period."
    },
    {
      "id": "ramada",
      "name": "Ramada by Wyndham Colombo",
      "city": "Colombo",
      "source": "https://www.ramadacolombo.com/banquets/",
      "description": "The Liberty Ballroom and other banquet spaces.",
      "checkedAt": "2026-10-02",
      "packages": [],
      "maxGuests": null,
      "quoteReason": "Request a dated quote from the hotel. No verified package price is on file for this period."
    },
    {
      "id": "itc",
      "name": "ITC Ratnadipa",
      "city": "Colombo",
      "source": "https://www.marriott.com/en-us/hotels/cmblc-itc-ratnadipa-a-luxury-collection-hotel-colombo/events/",
      "description": "Sangam Ballroom and Panorama Deck; banquet layouts up to 800 and 450 respectively.",
      "checkedAt": "2026-10-02",
      "packages": [],
      "maxGuests": 800,
      "quoteReason": "Request a dated quote from the hotel. No verified package price is on file for this period."
    },
    {
      "id": "sheraton",
      "name": "Sheraton Colombo Hotel",
      "city": "Colombo",
      "source": "https://www.marriott.com/en-us/hotels/cmbsi-sheraton-colombo-hotel/events/",
      "description": "Emerald ballroom, with a published banquet capacity of 140.",
      "checkedAt": "2026-10-02",
      "packages": [],
      "maxGuests": 140,
      "quoteReason": "Request a dated quote from the hotel. No verified package price is on file for this period."
    },
    {
      "id": "thilanka",
      "name": "Hotel Thilanka",
      "city": "Kandy",
      "source": "https://www.thilankahotel.com/wedding",
      "description": "Indoor banquet spaces and a mountain-view lawn. Venue selection affects the final total.",
      "checkedAt": "2026-10-02",
      "packages": [],
      "maxGuests": null,
      "quoteReason": "Request a dated quote from the hotel. No verified package price is on file for this period."
    },
    {
      "id": "mahaweli",
      "name": "Mahaweli Reach Hotel",
      "city": "Kandy",
      "source": "https://www.mahaweli.com/events/weddings/",
      "description": "Banquet, garden and riverside settings; local wedding options include ceremony elements and catering.",
      "checkedAt": "2026-10-02",
      "packages": [],
      "maxGuests": null,
      "quoteReason": "Request a dated quote from the hotel. No verified package price is on file for this period."
    },
    {
      "id": "jetwing-blue",
      "name": "Jetwing Blue",
      "city": "Negombo",
      "source": "https://www.jetwinghotels.com/jetwingblue/weddings/",
      "description": "Beach ceremonies and a ballroom for up to 500 guests.",
      "checkedAt": "2026-10-02",
      "packages": [],
      "maxGuests": 500,
      "quoteReason": "Request a dated quote from the hotel. No verified package price is on file for this period."
    },
    {
      "id": "laya",
      "name": "Laya Beach",
      "city": "Wadduwa",
      "source": "https://www.layahotels.lk/layabeach-offers.php",
      "description": "Beachfront celebrations in Wadduwa; separate from Colombo city.",
      "checkedAt": "2026-12-13",
      "packages": [],
      "maxGuests": null,
      "quoteReason": "Request a dated quote from the hotel. No verified package price is on file for this period."
    },
    {
      "id": "waters-edge",
      "name": "Waters Edge",
      "city": "Battaramulla",
      "source": "https://www.watersedge.lk/wedding/",
      "description": "Indoor halls and waterside outdoor wedding spaces.",
      "checkedAt": "2026-10-03",
      "packages": [],
      "maxGuests": null,
      "quoteReason": "Request a dated quote from the hotel. No verified package price is on file for this period."
    },
    {
      "id": "gnanam",
      "name": "Gnanam Hotel",
      "city": "Jaffna",
      "source": "https://gnanams.com/",
      "description": "Hotel with wedding and celebration facilities in Jaffna.",
      "checkedAt": "2026-10-03",
      "packages": [],
      "maxGuests": null,
      "quoteReason": "Request a dated quote from the hotel. No verified package price is on file for this period."
    },
    {
      "id": "chelva",
      "name": "Chelva Mahal",
      "city": "Jaffna",
      "source": "https://www.chelvamahal.com/",
      "description": "Dedicated wedding and reception venue in Jaffna.",
      "checkedAt": "2026-10-03",
      "packages": [],
      "maxGuests": null,
      "quoteReason": "Request a dated quote from the hotel. No verified package price is on file for this period."
    },
    {
      "id": "green-grass",
      "name": "Green Grass Hotel · Sangilian Hall",
      "city": "Jaffna",
      "source": "https://greengrass.lk/sangilian-hall/",
      "description": "A hall for wedding ceremonies and receptions.",
      "checkedAt": "2026-10-03",
      "packages": [],
      "maxGuests": null,
      "quoteReason": "Request a dated quote from the hotel. No verified package price is on file for this period."
    },
    {
      "id": "fox-jaffna",
      "name": "Fox Jaffna",
      "city": "Kokkuvil",
      "source": "https://www.foxresorts.com/fox-jaffna/private-events/",
      "description": "Private celebrations in Kokkuvil, in the Jaffna area.",
      "checkedAt": "2026-10-03",
      "packages": [],
      "maxGuests": null,
      "quoteReason": "Request a dated quote from the hotel. No verified package price is on file for this period."
    },
    {
      "id": "fg-golden",
      "name": "FG Golden River Hotel",
      "city": "Batticaloa",
      "source": "https://hotelfggoldenriver.lk/",
      "description": "Wedding hall and accommodation in Batticaloa.",
      "checkedAt": "2026-10-03",
      "packages": [],
      "maxGuests": null,
      "quoteReason": "Request a dated quote from the hotel. No verified package price is on file for this period."
    },
    {
      "id": "batti-beach",
      "name": "Batticaloa Beach Resort",
      "city": "Batticaloa",
      "source": "https://www.batticaloabeachresort.com/",
      "description": "Indoor and outdoor function facilities in Kallady.",
      "checkedAt": "2026-10-03",
      "packages": [],
      "maxGuests": null,
      "quoteReason": "Request a dated quote from the hotel. No verified package price is on file for this period."
    },
    {
      "id": "trinco-blu",
      "name": "Trinco Blu by Cinnamon",
      "city": "Trincomalee",
      "source": "https://www.cinnamonhotels.com/trinco-blu-by-cinnamon/meetings-events",
      "description": "Beach and garden spaces for weddings and receptions.",
      "checkedAt": "2026-10-03",
      "packages": [],
      "maxGuests": null,
      "quoteReason": "Request a dated quote from the hotel. No verified package price is on file for this period."
    },
    {
      "id": "heritage-anura",
      "name": "Heritage Hotel",
      "city": "Anuradhapura",
      "source": "https://heritagehotel.lk/BanquetHalls.html",
      "description": "Two ballrooms and garden settings for weddings.",
      "checkedAt": "2026-10-03",
      "packages": [],
      "maxGuests": null,
      "quoteReason": "Request a dated quote from the hotel. No verified package price is on file for this period."
    },
    {
      "id": "sooriya",
      "name": "Sooriya Wessagiri Resort",
      "city": "Anuradhapura",
      "source": "https://sooriyawessagiriresort.com/",
      "description": "Two air-conditioned function halls for weddings and events.",
      "checkedAt": "2026-10-03",
      "packages": [],
      "maxGuests": null,
      "quoteReason": "Request a dated quote from the hotel. No verified package price is on file for this period."
    },
    {
      "id": "rajarata",
      "name": "Rajarata Hotel",
      "city": "Anuradhapura",
      "source": "https://rajaratahotel.lk/contact",
      "description": "Margosa Garden is an open-air venue for wedding celebrations.",
      "checkedAt": "2026-10-03",
      "packages": [],
      "maxGuests": null,
      "quoteReason": "Request a dated quote from the hotel. No verified package price is on file for this period."
    },
    {
      "id": "crown-badulla",
      "name": "Crown Regency",
      "city": "Badulla",
      "source": "https://crownregencybadulla.com/",
      "description": "Golden Crown banquet hall and hotel accommodation.",
      "checkedAt": "2026-10-03",
      "packages": [],
      "maxGuests": null,
      "quoteReason": "Request a dated quote from the hotel. No verified package price is on file for this period."
    },
    {
      "id": "heritage-badulla",
      "name": "Heritage Grand",
      "city": "Badulla",
      "source": "https://www.heritagebadulla.com/index.html",
      "description": "Banquet halls for weddings and homecoming celebrations.",
      "checkedAt": "2026-10-03",
      "packages": [],
      "maxGuests": null,
      "quoteReason": "Request a dated quote from the hotel. No verified package price is on file for this period."
    },
    {
      "id": "kethumathee",
      "name": "Kethumathee Hotel",
      "city": "Ratnapura",
      "source": "https://kethumatheehotel.lk/",
      "description": "Air-conditioned wedding banquet facilities near New Town.",
      "checkedAt": "2026-10-03",
      "packages": [],
      "maxGuests": null,
      "quoteReason": "Request a dated quote from the hotel. No verified package price is on file for this period."
    },
    {
      "id": "grand-amanee",
      "name": "Grand Amanee",
      "city": "Ratnapura",
      "source": "https://grandamanee.com/",
      "description": "Amanee Grand Ballroom and Sapphire Hall for celebrations.",
      "checkedAt": "2026-10-03",
      "packages": [],
      "maxGuests": null,
      "quoteReason": "Request a dated quote from the hotel. No verified package price is on file for this period."
    },
    {
      "id": "silver-ray",
      "name": "Grand Silver Ray",
      "city": "Lellopitiya",
      "source": "https://www.silverray.lk/",
      "description": "Cat’s Eye banquet halls in Lellopitiya, in the Ratnapura area.",
      "checkedAt": "2026-10-03",
      "packages": [],
      "maxGuests": null,
      "quoteReason": "Request a dated quote from the hotel. No verified package price is on file for this period."
    },
    {
      "id": "shans",
      "name": "Hotel Shans",
      "city": "Galigamuwa",
      "source": "https://hotelshans.lk/",
      "description": "Silver, Gold and Platinum wedding options in the Kegalle area.",
      "checkedAt": "2026-10-03",
      "packages": [],
      "maxGuests": null,
      "quoteReason": "Request a dated quote from the hotel. No verified package price is on file for this period."
    },
    {
      "id": "kynrock",
      "name": "Kynrock Airport Hotel",
      "city": "Katunayake",
      "source": "https://kynrockhotels.com/kynrock-katunayake/wedding",
      "description": "Gold wedding package and customised celebration arrangements.",
      "checkedAt": "2026-10-03",
      "packages": [],
      "maxGuests": null,
      "quoteReason": "Request a dated quote from the hotel. No verified package price is on file for this period."
    },
    {
      "id": "soba",
      "name": "Soba Lanka Holiday Resort",
      "city": "Melsiripura",
      "source": "https://sobalanka.com/packages/wedding",
      "description": "Grand Ballroom wedding packages. Sapphire Ballroom is listed as under construction.",
      "checkedAt": "2026-10-03",
      "packages": [],
      "maxGuests": null,
      "quoteReason": "Request a dated quote from the hotel. No verified package price is on file for this period."
    },
    {
      "id": "ahas",
      "name": "Ahas Pokuna Holiday Resort",
      "city": "Barandana",
      "source": "https://ahaspokunaholidayresort.com/wedding/",
      "description": "Wedding halls and gardens in Barandana, in the Kurunegala area.",
      "checkedAt": "2026-10-03",
      "packages": [],
      "maxGuests": null,
      "quoteReason": "Request a dated quote from the hotel. No verified package price is on file for this period."
    },
    {
      "id": "sisila",
      "name": "Sisila Inn Hotel",
      "city": "Ambepussa",
      "source": "https://sisilahotels.com/wedding",
      "description": "Indoor wedding and event halls in Ambepussa.",
      "checkedAt": "2026-10-03",
      "packages": [],
      "maxGuests": null,
      "quoteReason": "Request a dated quote from the hotel. No verified package price is on file for this period."
    },
    {
      "id": "shangri-hamb",
      "name": "Shangri-La Hambantota",
      "city": "Hambantota",
      "source": "https://www.shangri-la.com/hambantota/shangrila/weddings-celebrations/event-spaces/",
      "description": "Grand Ballroom and outdoor celebration spaces.",
      "checkedAt": "2026-10-03",
      "packages": [],
      "maxGuests": null,
      "quoteReason": "Request a dated quote from the hotel. No verified package price is on file for this period."
    },
    {
      "id": "jetwing-light",
      "name": "Jetwing Lighthouse",
      "city": "Galle",
      "source": "https://www.jetwinghotels.com/jetwinglighthouse/weddings/",
      "description": "Eddystone Hall and seaside wedding settings.",
      "checkedAt": "2026-10-03",
      "packages": [],
      "maxGuests": null,
      "quoteReason": "Request a dated quote from the hotel. No verified package price is on file for this period."
    },
    {
      "id": "jetwing-beach",
      "name": "Jetwing Beach",
      "city": "Negombo",
      "source": "https://www.jetwinghotels.com/jetwingbeach/weddings/",
      "description": "Beachside wedding arrangements and outdoor celebrations.",
      "checkedAt": "2026-10-03",
      "packages": [],
      "maxGuests": null,
      "quoteReason": "Request a dated quote from the hotel. No verified package price is on file for this period."
    },
    {
      "id": "kandalama",
      "name": "Heritance Kandalama",
      "city": "Dambulla",
      "source": "https://www.heritancehotels.com/kandalama/weddings/",
      "description": "Banquet, intimate and destination wedding options in the Kandalama area.",
      "checkedAt": "2026-10-03",
      "packages": [],
      "maxGuests": null,
      "quoteReason": "Request a dated quote from the hotel. No verified package price is on file for this period."
    },
    {
      "id": "taj-bentota",
      "name": "Taj Bentota Resort & Spa",
      "city": "Bentota",
      "source": "https://www.tajhotels.com/en-in/hotels/taj-bentota-sri-lanka/meetings-and-event-venues",
      "description": "Seaside celebration settings and event spaces.",
      "checkedAt": "2026-10-03",
      "packages": [],
      "maxGuests": null,
      "quoteReason": "Request a dated quote from the hotel. No verified package price is on file for this period."
    },
    {
      "id": "anantara-kalutara",
      "name": "Anantara Kalutara Resort",
      "city": "Kalutara",
      "source": "https://www.anantara.com/en/kalutara/weddings",
      "description": "Ballroom, garden and beach wedding settings.",
      "checkedAt": "2026-10-03",
      "packages": [],
      "maxGuests": null,
      "quoteReason": "Request a dated quote from the hotel. No verified package price is on file for this period."
    },
    {
      "id": "anantara-tangalle",
      "name": "Anantara Peace Haven Tangalle Resort",
      "city": "Tangalle",
      "source": "https://www.anantara.com/en/peace-haven-tangalle/weddings",
      "description": "Clifftop wedding celebrations at Peace Haven Bungalow.",
      "checkedAt": "2026-10-03",
      "packages": [],
      "maxGuests": null,
      "quoteReason": "Request a dated quote from the hotel. No verified package price is on file for this period."
    },
    {
      "id": "anantaya-chilaw",
      "name": "Anantaya Resort & Spa Chilaw",
      "city": "Chilaw",
      "source": "https://www.anantaya.lk/chilaw/weddings.html",
      "description": "Beach and indoor wedding spaces in the Chilaw area.",
      "checkedAt": "2026-10-03",
      "packages": [],
      "maxGuests": null,
      "quoteReason": "Request a dated quote from the hotel. No verified package price is on file for this period."
    },
    {
      "id": "anantaya-passikudah",
      "name": "Anantaya Resort & Spa Passikudah",
      "city": "Passikudah",
      "source": "https://www.anantaya.lk/passikudah/weddings.html",
      "description": "Beach ceremonies and indoor wedding celebrations.",
      "checkedAt": "2026-10-03",
      "packages": [],
      "maxGuests": null,
      "quoteReason": "Request a dated quote from the hotel. No verified package price is on file for this period."
    },
    {
      "id": "araliya-unawatuna",
      "name": "Araliya Beach Resort",
      "city": "Unawatuna",
      "source": "https://www.araliyaresorts.com/araliya-beach-resort/weddings/",
      "description": "Empire and Araliya ballrooms with coastal views.",
      "checkedAt": "2026-10-03",
      "packages": [],
      "maxGuests": null,
      "quoteReason": "Request a dated quote from the hotel. No verified package price is on file for this period."
    },
    {
      "id": "araliya-red",
      "name": "Araliya Red",
      "city": "Nuwara Eliya",
      "source": "https://www.araliyaresorts.com/araliya-red/",
      "description": "Wedding venues and catering in Nuwara Eliya.",
      "checkedAt": "2026-12-13",
      "packages": [],
      "maxGuests": null,
      "quoteReason": "Request a dated quote from the hotel. No verified package price is on file for this period."
    },
    {
      "id": "sudu-araliya",
      "name": "Hotel Sudu Araliya",
      "city": "Polonnaruwa",
      "source": "https://www.araliyaresorts.com/hotel-sudu-araliya/weddings/",
      "description": "Lake View Hall and outdoor wedding spaces.",
      "checkedAt": "2026-10-03",
      "packages": [],
      "maxGuests": null,
      "quoteReason": "Request a dated quote from the hotel. No verified package price is on file for this period."
    }
  ],
  "cityAliases": {
    "nuwaraeliya": "Nuwara Eliya",
    "trinco": "Trincomalee",
    "trincomalee": "Trincomalee",
    "pasikuda": "Passikudah",
    "pasikudah": "Passikudah",
    "passikuda": "Passikudah",
    "rathnapura": "Ratnapura"
  },
  "updatedAt": "2026-12-13",
  "suggestedCities": [
    "Akkaraipattu",
    "Akuressa",
    "Ambalangoda",
    "Ambepussa",
    "Ampara",
    "Anuradhapura",
    "Arugam Bay",
    "Avissawella",
    "Badulla",
    "Balangoda",
    "Bandarawela",
    "Barandana",
    "Battaramulla",
    "Batticaloa",
    "Bentota",
    "Beruwala",
    "Chavakachcheri",
    "Chenkalady",
    "Chilaw",
    "Colombo",
    "Dambulla",
    "Dankotuwa",
    "Dehiwala",
    "Deniyaya",
    "Dikwella",
    "Divulapitiya",
    "Ella",
    "Elpitiya",
    "Embilipitiya",
    "Galigamuwa",
    "Galle",
    "Gampaha",
    "Gampola",
    "Habarana",
    "Hambantota",
    "Haputale",
    "Hatton",
    "Hikkaduwa",
    "Horana",
    "Ja-Ela",
    "Jaffna",
    "Kadawatha",
    "Kalmunai",
    "Kalutara",
    "Kandy",
    "Katugastota",
    "Katunayake",
    "Kegalle",
    "Kekirawa",
    "Kilinochchi",
    "Kiribathgoda",
    "Kokkuvil",
    "Kottawa",
    "Kuliyapitiya",
    "Kundasale",
    "Kurunegala",
    "Lellopitiya",
    "Maharagama",
    "Malabe",
    "Mannar",
    "Marawila",
    "Matale",
    "Matara",
    "Medawachchiya",
    "Melsiripura",
    "Minuwangoda",
    "Mirissa",
    "Monaragala",
    "Moratuwa",
    "Mount Lavinia",
    "Mullaitivu",
    "Narammala",
    "Nawalapitiya",
    "Negombo",
    "Nikaweratiya",
    "Nittambuwa",
    "Nugegoda",
    "Nuwara Eliya",
    "Panadura",
    "Passikudah",
    "Peradeniya",
    "Point Pedro",
    "Polonnaruwa",
    "Pottuvil",
    "Puttalam",
    "Ratnapura",
    "Sigiriya",
    "Tangalle",
    "Tissamaharama",
    "Trincomalee",
    "Unawatuna",
    "Valvettithurai",
    "Vavuniya",
    "Wadduwa",
    "Wattala",
    "Weligama",
    "Wennappuwa"
  ]
};
 if(typeof module!=="undefined"&&module.exports)module.exports=data;else root.SerandibVenueData=data;
})(typeof globalThis!=="undefined"?globalThis:this);
