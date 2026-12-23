# What an assistant asks Deshkit

Written by `transcript.mjs`, which talks to the real server. The questions are examples. An assistant decides by itself which
tools it calls, so yours may take another way to the answer.

## We pay salaries on the last working day before Eid-ul-Fitr 2027. Which day is that, and can it change?

`get_holidays` {"year":2027,"from":"2027-03-01","to":"2027-03-15"}

```text
2027-03-05 Jumatul Bida (depends on the moon and may move); 2027-03-06 Shivaratri (optional holiday); 2027-03-07 Shab-e-Qadr (executive order holiday; depends on the moon and may move); 2027-03-08 Eid-ul-Fitr holiday (executive order holiday; depends on the moon and may move); 2027-03-09 Eid-ul-Fitr holiday (executive order holiday; depends on the moon and may move); 2027-03-10 Eid-ul-Fitr (depends on the moon and may move); 2027-03-11 Eid-ul-Fitr holiday (executive order holiday; depends on the moon and may move); 2027-03-12 Eid-ul-Fitr holiday (executive order holiday; depends on the moon and may move); 2027-03-13 Eid-ul-Fitr holiday (optional holiday; depends on the moon and may move).
```

`check_working_day` {"date":"2027-03-04"}

```text
Government offices are open on Thursday, 2027-03-04: a normal working day. The next working day is 2027-03-14.
```

## A customer wrote "Comilla, 3500". What is that?

`search_places` {"query":"Comilla","limit":1}

```text
Cumilla District (কুমিল্লা), Chattogram Division [ds-2019].
```

## Write 1,25,000.50 taka for a cheque, in Bangla.

`format_money` {"amount":"125000.50","style":"words_bn"}

```text
এক লক্ষ পঁচিশ হাজার টাকা পঞ্চাশ পয়সা মাত্র
```

## Is 01700-000000 a mobile number?

`phone_info` {"number":"01700-000000"}

```text
+880 1700-000000 has the form of a mobile number. Its prefix was given to Grameenphone, but people can keep a number when they change operator. This does not say that it is in use.
```
